'use server';

import { db, leads, contacts, notes, tasks, companies, deals, organizations, aiUsage } from '@/db';
import { eq, and, isNull, gte, sql } from 'drizzle-orm';
import { getSession } from '@/lib/session';
import { checkRateLimit } from '@/lib/ratelimit';
import { 
  generateEmailDraft, 
  scoreLead, 
  summarizeTranscript, 
  translateSearchQuery,
  SearchFilterResult,
  LeadScoreResult
} from '@/lib/gemini';
import { sendEmail } from '@/lib/resend';
import { ActionResponse } from './auth';
import { z } from 'zod';

const AI_LIMITS: Record<string, number> = {
  free: 2.00,
  starter: 10.00,
  pro: 50.00,
};

// Helper to check and enforce AI limits (Fix 7)
async function checkAndEnforceAiUsage(orgId: string) {
  const org = await db.query.organizations.findFirst({
    where: eq(organizations.id, orgId),
  });
  const plan = (org?.plan || 'free').toLowerCase();
  const limit = AI_LIMITS[plan] || AI_LIMITS.free;

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const usageRecords = await db.select({
    totalCost: sql<number>`COALESCE(sum(cast(${aiUsage.estimatedCostUsd} as double precision)), 0)`
  }).from(aiUsage).where(
    and(
      eq(aiUsage.organizationId, orgId),
      gte(aiUsage.createdAt, startOfMonth)
    )
  );

  const currentMonthSpend = Number(usageRecords[0]?.totalCost || 0);
  if (currentMonthSpend >= limit) {
    throw new Error("Monthly AI usage limit reached. Upgrade your plan to continue.");
  }
}

// Helper to insert AI transaction records (Fix 7)
async function recordAiUsage(
  orgId: string,
  userId: string,
  feature: 'LEAD_SCORE' | 'EMAIL_DRAFT' | 'MEETING_SUMMARY' | 'NL_SEARCH',
  usage?: { inputTokens: number; outputTokens: number }
) {
  if (!usage) return;

  const inputPricePerToken = 0.075 / 1000000;
  const outputPricePerToken = 0.30 / 1000000;
  const cost = (usage.inputTokens * inputPricePerToken) + (usage.outputTokens * outputPricePerToken);

  await db.insert(aiUsage).values({
    organizationId: orgId,
    userId,
    feature,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    estimatedCostUsd: cost.toFixed(6),
  });
}

// Helper to get active session
async function getValidatedSession() {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

// Helper to fetch history/context of a timeline
async function getTimelineContextText(entityType: 'CONTACT' | 'LEAD' | 'DEAL', entityId: string, orgId: string) {
  const history = await db.query.notes.findMany({
    where: and(
      eq(notes.organizationId, orgId),
      eq(notes.linkedEntityType, entityType),
      eq(notes.linkedEntityId, entityId)
    ),
    orderBy: (notes, { desc }) => [desc(notes.createdAt)],
    limit: 10,
  });

  if (history.length === 0) return 'No previous notes logged.';
  return history
    .map((n) => `[${n.noteType}] ${n.createdAt.toLocaleDateString()}: ${n.content}`)
    .join('\n');
}

// --- 1. AI EMAIL DRAFTING ACTION ---
export async function draftContactEmail(contactId: string, userIntent: string): Promise<ActionResponse<{ subject: string; body: string }>> {
  try {
    const session = await getValidatedSession();

    // Upstash Rate limiting
    const rateCheck = await checkRateLimit(`email_${session.organizationId}`);
    if (!rateCheck.success) {
      return { success: false, error: 'AI request limit reached. Please try again in a minute.' };
    }

    // Fetch Contact
    const contact = await db.query.contacts.findFirst({
      where: and(
        eq(contacts.id, contactId),
        eq(contacts.organizationId, session.organizationId),
        isNull(contacts.deletedAt)
      ),
      with: { company: true },
    });

    if (!contact) {
      return { success: false, error: 'Contact not found' };
    }

    // Gather Timeline context
    const context = await getTimelineContextText('CONTACT', contactId, session.organizationId);

    // Enforce AI limit
    await checkAndEnforceAiUsage(session.organizationId);

    // Call Gemini API
    const response = await generateEmailDraft(
      `${contact.firstName} ${contact.lastName || ''}`.trim(),
      contact.jobTitle,
      contact.company ? contact.company.name : null,
      context,
      userIntent
    );

    // Record usage
    if (response.isAiGenerated && response.usage) {
      await recordAiUsage(session.organizationId, session.userId, 'EMAIL_DRAFT', response.usage);
    }

    // Parse Subject and Body
    let subject = 'Follow-up from AuraCRM';
    let body = response.text;

    const subjectMatch = response.text.match(/^Subject:\s*(.+)$/m);
    if (subjectMatch) {
      subject = subjectMatch[1].trim();
      body = response.text.replace(/^Subject:\s*.+$/m, '').trim();
    }

    return { success: true, data: { subject, body } };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- 2. SEND DRAFTED EMAIL ACTION ---
export async function sendContactEmail(contactId: string, subject: string, body: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    // Fetch Contact
    const contact = await db.query.contacts.findFirst({
      where: and(
        eq(contacts.id, contactId),
        eq(contacts.organizationId, session.organizationId),
        isNull(contacts.deletedAt)
      ),
    });

    if (!contact || !contact.email) {
      return { success: false, error: 'Contact does not have a registered email address.' };
    }

    // Dispatch email
    const emailRes = await sendEmail(contact.email, subject, body.replace(/\n/g, '<br />'));
    if (!emailRes.success) {
      return { success: false, error: emailRes.error };
    }

    // Create system timeline log
    await db.insert(notes).values({
      organizationId: session.organizationId,
      authorId: session.userId,
      content: `Sent email with subject: "${subject}"\n\n--- Body ---\n${body}`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'CONTACT',
      linkedEntityId: contactId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- 3. AI LEAD SCORING ACTION ---
export async function calculateLeadScore(leadId: string): Promise<ActionResponse<LeadScoreResult>> {
  try {
    const session = await getValidatedSession();

    const rateCheck = await checkRateLimit(`scoring_${session.organizationId}`);
    if (!rateCheck.success) {
      return { success: false, error: 'AI limit reached. Try again in a minute.' };
    }

    // Fetch Lead
    const lead = await db.query.leads.findFirst({
      where: and(
        eq(leads.id, leadId),
        eq(leads.organizationId, session.organizationId),
        isNull(leads.deletedAt)
      ),
    });

    if (!lead) {
      return { success: false, error: 'Lead not found' };
    }

    // Fetch context
    const context = await getTimelineContextText('LEAD', leadId, session.organizationId);

    // Enforce AI limit
    await checkAndEnforceAiUsage(session.organizationId);

    // Call Gemini
    const result = await scoreLead(lead.title, parseFloat(lead.value), lead.source, context);

    // Record usage
    if (result.isAiGenerated && result.usage) {
      await recordAiUsage(session.organizationId, session.userId, 'LEAD_SCORE', result.usage);
    }

    // Update database confidence score if score is calculated
    if (result.score !== null) {
      await db.update(leads)
        .set({ confidence: result.score, updatedAt: new Date() })
        .where(eq(leads.id, leadId));
    }

    // Audit log
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: result.isAiGenerated 
        ? `AI Score calculated: ${result.score}%.\nJustifications:\n${result.explanation.map(b => `- ${b}`).join('\n')}`
        : `AI Score calculation unavailable (Mock mode: ${result.reason})`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'LEAD',
      linkedEntityId: leadId,
    });

    return { success: true, data: result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- 4. MEETING SUMMARIZATION & TASKS GENERATION ACTION ---
export async function summarizeMeetingTranscript(
  entityType: 'CONTACT' | 'LEAD' | 'DEAL',
  entityId: string,
  transcript: string
): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    const rateCheck = await checkRateLimit(`summary_${session.organizationId}`);
    if (!rateCheck.success) {
      return { success: false, error: 'AI limit reached. Try again in a minute.' };
    }

    // Verify entity ownership first (Fix 4)
    if (entityType === 'CONTACT') {
      const contact = await db.query.contacts.findFirst({
        where: and(eq(contacts.id, entityId), eq(contacts.organizationId, session.organizationId)),
      });
      if (!contact) {
        throw new Error('Contact not found or does not belong to this organization');
      }
    } else if (entityType === 'LEAD') {
      const lead = await db.query.leads.findFirst({
        where: and(eq(leads.id, entityId), eq(leads.organizationId, session.organizationId)),
      });
      if (!lead) {
        throw new Error('Lead not found or does not belong to this organization');
      }
    } else if (entityType === 'DEAL') {
      const deal = await db.query.deals.findFirst({
        where: and(eq(deals.id, entityId), eq(deals.organizationId, session.organizationId)),
      });
      if (!deal) {
        throw new Error('Deal not found or does not belong to this organization');
      }
    }

    // Enforce AI limit
    await checkAndEnforceAiUsage(session.organizationId);

    // Call Gemini
    const result = await summarizeTranscript(transcript);

    // Record usage
    if (result.isAiGenerated && result.usage) {
      await recordAiUsage(session.organizationId, session.userId, 'MEETING_SUMMARY', result.usage);
    }

    // 1. Insert Summary Note
    await db.insert(notes).values({
      organizationId: session.organizationId,
      authorId: session.userId,
      content: result.isAiGenerated 
        ? `[AI Summarized Meeting]\n\n${result.summary}`
        : `[Mock Meeting Summary]`,
      noteType: 'AI_SUMMARY',
      linkedEntityType: entityType,
      linkedEntityId: entityId,
    });

    // 2. Generate tasks in DB for each action item
    if (result.isAiGenerated && result.actionItems && result.actionItems.length > 0) {
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

      for (const item of result.actionItems) {
        await db.insert(tasks).values({
          organizationId: session.organizationId,
          assignedToId: session.userId,
          title: item,
          description: 'Extracted automatically from meeting summarization transcript.',
          dueDate: threeDaysFromNow,
          status: 'TODO',
          priority: 'MEDIUM',
          linkedEntityType: entityType,
          linkedEntityId: entityId,
        });
      }
    }

    // 3. Update Lead Status if suggested & entity is Lead
    if (entityType === 'LEAD' && result.isAiGenerated && result.suggestedStatus) {
      // Verify Lead
      const currentLead = await db.query.leads.findFirst({
        where: eq(leads.id, entityId),
      });
      if (currentLead && currentLead.status !== result.suggestedStatus) {
        await db.update(leads)
          .set({ status: result.suggestedStatus, updatedAt: new Date() })
          .where(eq(leads.id, entityId));

        // Create log for status update
        await db.insert(notes).values({
          organizationId: session.organizationId,
          content: `Status updated to ${result.suggestedStatus} based on AI Call Summary.`,
          noteType: 'SYSTEM_LOG',
          linkedEntityType: 'LEAD',
          linkedEntityId: entityId,
        });
      }
    }

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- 5. NATURAL LANGUAGE SEARCH TRANSLATION & VALIDATION ACTION ---

// Strict Zod safety validation allowlist
const AllowedTables = z.enum(['leads', 'contacts', 'deals', 'tasks', 'companies']);
const AllowedFields = z.enum([
  'value', 'status', 'stage', 'expectedCloseDate', 'createdAt', 'title', 'name', 'email', 'firstName', 'lastName', 'domain', 'industry', 'priority'
]);
const AllowedOperators = z.enum(['eq', 'ne', 'gt', 'lt', 'contains']);

const SearchQuerySchema = z.object({
  table: AllowedTables,
  filters: z.array(z.object({
    field: AllowedFields,
    operator: AllowedOperators,
    value: z.union([z.string(), z.number()])
  }))
});

export async function executeNaturalLanguageSearch(query: string): Promise<ActionResponse<{ table: string; results: any[] }>> {
  try {
    const session = await getValidatedSession();

    // Enforce AI limit
    await checkAndEnforceAiUsage(session.organizationId);

    // Call Gemini to translate query
    const rawTranslation = await translateSearchQuery(query);

    // Record usage
    if (rawTranslation.isAiGenerated && rawTranslation.usage) {
      await recordAiUsage(session.organizationId, session.userId, 'NL_SEARCH', rawTranslation.usage);
    }

    // Safety validation step: Validate output strictly against schema
    const validation = SearchQuerySchema.safeParse(rawTranslation);
    if (!validation.success) {
      console.warn('AI query failed validation:', validation.error);
      return { success: false, error: 'Could not construct a safe search query from your request. Please try structured filters.' };
    }

    const { table, filters } = validation.data;
    let results: any[] = [];

    // Query Drizzle based on validated parameters safely
    if (table === 'leads') {
      results = await db.query.leads.findMany({
        where: and(
          eq(leads.organizationId, session.organizationId),
          isNull(leads.deletedAt)
        ),
        with: { contact: true },
      });
    } else if (table === 'contacts') {
      results = await db.query.contacts.findMany({
        where: and(
          eq(contacts.organizationId, session.organizationId),
          isNull(contacts.deletedAt)
        ),
        with: { company: true },
      });
    } else if (table === 'deals') {
      results = await db.query.deals.findMany({
        where: and(
          eq(deals.organizationId, session.organizationId),
          isNull(deals.deletedAt)
        ),
        with: { contact: true },
      });
    } else if (table === 'companies') {
      results = await db.query.companies.findMany({
        where: eq(companies.organizationId, session.organizationId),
      });
    } else if (table === 'tasks') {
      results = await db.query.tasks.findMany({
        where: and(
          eq(tasks.organizationId, session.organizationId),
          isNull(tasks.deletedAt)
        ),
      });
    }

    // Apply filters in memory for safety & simplicity
    const filteredResults = results.filter((row) => {
      return filters.every((filter) => {
        const val = row[filter.field as keyof typeof row];
        if (val === undefined || val === null) return false;

        const rowVal = typeof val === 'number' ? val : parseFloat(val as string);
        const filterVal = typeof filter.value === 'number' ? filter.value : parseFloat(filter.value);

        switch (filter.operator) {
          case 'eq':
            return String(val).toLowerCase() === String(filter.value).toLowerCase();
          case 'ne':
            return String(val).toLowerCase() !== String(filter.value).toLowerCase();
          case 'contains':
            return String(val).toLowerCase().includes(String(filter.value).toLowerCase());
          case 'gt':
            return !isNaN(rowVal) && !isNaN(filterVal) && rowVal > filterVal;
          case 'lt':
            return !isNaN(rowVal) && !isNaN(filterVal) && rowVal < filterVal;
          default:
            return false;
        }
      });
    });

    return { 
      success: true, 
      data: { 
        table, 
        results: filteredResults 
      } 
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
