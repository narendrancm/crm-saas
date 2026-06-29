'use server';

import { db, companies, contacts, leads, notes, deals, tasks, users } from '@/db';
import { eq, and, isNull, desc } from 'drizzle-orm';
import { getSession } from '@/lib/session';
import { ActionResponse } from './auth';

// Helper to check session & return orgId
async function getValidatedSession() {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

// --- COMPANIES ACTIONS ---

export async function getCompanies(): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.companies.findMany({
      where: eq(companies.organizationId, session.organizationId),
      orderBy: [desc(companies.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createCompany(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const name = formData.get('name') as string;
    const domain = formData.get('domain') as string;
    const industry = formData.get('industry') as string;

    if (!name) {
      return { success: false, error: 'Company name is required' };
    }

    await db.insert(companies).values({
      organizationId: session.organizationId,
      name,
      domain: domain || null,
      industry: industry || null,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- CONTACTS ACTIONS ---

export async function getContacts(): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.contacts.findMany({
      where: and(
        eq(contacts.organizationId, session.organizationId),
        isNull(contacts.deletedAt)
      ),
      with: {
        company: true,
      },
      orderBy: [desc(contacts.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createContact(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;
    const email = formData.get('email') as string;
    const phone = formData.get('phone') as string;
    const jobTitle = formData.get('jobTitle') as string;
    const companyId = formData.get('companyId') as string;

    if (!firstName) {
      return { success: false, error: 'First name is required' };
    }

    if (companyId) {
      const company = await db.query.companies.findFirst({
        where: and(eq(companies.id, companyId), eq(companies.organizationId, session.organizationId)),
      });
      if (!company) {
        throw new Error('Company not found or does not belong to this organization');
      }
    }

    await db.insert(contacts).values({
      organizationId: session.organizationId,
      companyId: companyId ? companyId : null,
      firstName,
      lastName: lastName || null,
      email: email || null,
      phone: phone || null,
      jobTitle: jobTitle || null,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteContact(contactId: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    
    // Soft Delete
    await db.update(contacts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(contacts.id, contactId),
        eq(contacts.organizationId, session.organizationId)
      ));
      
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- LEADS ACTIONS ---

export async function getLeads(): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.leads.findMany({
      where: and(
        eq(leads.organizationId, session.organizationId),
        isNull(leads.deletedAt)
      ),
      with: {
        contact: {
          with: {
            company: true
          }
        }
      },
      orderBy: [desc(leads.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createLead(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const title = formData.get('title') as string;
    const status = formData.get('status') as string || 'NEW';
    const source = formData.get('source') as string;
    const value = formData.get('value') as string || '0.00';
    const confidence = parseInt(formData.get('confidence') as string || '50', 10);
    const contactId = formData.get('contactId') as string;

    if (!title) {
      return { success: false, error: 'Lead title is required' };
    }

    if (contactId) {
      const contact = await db.query.contacts.findFirst({
        where: and(eq(contacts.id, contactId), eq(contacts.organizationId, session.organizationId)),
      });
      if (!contact) {
        throw new Error('Contact not found or does not belong to this organization');
      }
    }

    const [newLead] = await db.insert(leads).values({
      organizationId: session.organizationId,
      contactId: contactId ? contactId : null,
      title,
      status,
      source: source || null,
      value,
      confidence,
    }).returning();

    // Create initial audit log
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: `Lead created with status: ${status}`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'LEAD',
      linkedEntityId: newLead.id,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateLeadStatus(leadId: string, newStatus: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    
    // Fetch current status
    const currentLead = await db.query.leads.findFirst({
      where: and(
        eq(leads.id, leadId),
        eq(leads.organizationId, session.organizationId)
      ),
    });

    if (!currentLead) {
      return { success: false, error: 'Lead not found' };
    }

    const oldStatus = currentLead.status;
    if (oldStatus === newStatus) {
      return { success: true };
    }

    // Update status
    await db.update(leads)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(and(
        eq(leads.id, leadId),
        eq(leads.organizationId, session.organizationId)
      ));

    // Audit Trail: Create SYSTEM_LOG note
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: `Status changed from ${oldStatus} to ${newStatus}`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'LEAD',
      linkedEntityId: leadId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateLead(leadId: string, formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const title = formData.get('title') as string;
    const source = formData.get('source') as string;
    const value = formData.get('value') as string;
    const confidence = parseInt(formData.get('confidence') as string, 10);
    const contactId = formData.get('contactId') as string;

    if (!title) {
      return { success: false, error: 'Lead title is required' };
    }

    if (contactId) {
      const contact = await db.query.contacts.findFirst({
        where: and(eq(contacts.id, contactId), eq(contacts.organizationId, session.organizationId)),
      });
      if (!contact) {
        throw new Error('Contact not found or does not belong to this organization');
      }
    }

    await db.update(leads)
      .set({
        title,
        source: source || null,
        value: value || '0.00',
        confidence: isNaN(confidence) ? 50 : confidence,
        contactId: contactId ? contactId : null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(leads.id, leadId),
        eq(leads.organizationId, session.organizationId)
      ));

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteLead(leadId: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    // Soft Delete
    await db.update(leads)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(leads.id, leadId),
        eq(leads.organizationId, session.organizationId)
      ));

    // Audit Trail: Create SYSTEM_LOG note for deletion
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: 'Lead soft-deleted.',
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'LEAD',
      linkedEntityId: leadId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- DEALS ACTIONS ---

export async function getDeals(): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.deals.findMany({
      where: and(
        eq(deals.organizationId, session.organizationId),
        isNull(deals.deletedAt)
      ),
      with: {
        contact: {
          with: {
            company: true
          }
        },
        lead: true
      },
      orderBy: [desc(deals.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createDeal(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const title = formData.get('title') as string;
    const value = formData.get('value') as string;
    const stage = formData.get('stage') as string || 'PROPOSAL';
    const contactId = formData.get('contactId') as string;
    const leadId = formData.get('leadId') as string;
    const expectedCloseDateRaw = formData.get('expectedCloseDate') as string;

    if (!title || !value || !contactId) {
      return { success: false, error: 'Title, Value, and Contact are required' };
    }

    if (contactId) {
      const contact = await db.query.contacts.findFirst({
        where: and(eq(contacts.id, contactId), eq(contacts.organizationId, session.organizationId)),
      });
      if (!contact) {
        throw new Error('Contact not found or does not belong to this organization');
      }
    }

    if (leadId) {
      const lead = await db.query.leads.findFirst({
        where: and(eq(leads.id, leadId), eq(leads.organizationId, session.organizationId)),
      });
      if (!lead) {
        throw new Error('Lead not found or does not belong to this organization');
      }
    }

    const expectedCloseDate = expectedCloseDateRaw ? new Date(expectedCloseDateRaw) : null;

    const [newDeal] = await db.insert(deals).values({
      organizationId: session.organizationId,
      contactId,
      leadId: leadId ? leadId : null,
      title,
      value,
      stage,
      expectedCloseDate,
    }).returning();

    // Create system log note
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: `Deal created in stage: ${stage}`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'DEAL',
      linkedEntityId: newDeal.id,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateDealStage(dealId: string, newStage: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    // Fetch current stage
    const currentDeal = await db.query.deals.findFirst({
      where: and(
        eq(deals.id, dealId),
        eq(deals.organizationId, session.organizationId)
      ),
    });

    if (!currentDeal) {
      return { success: false, error: 'Deal not found' };
    }

    const oldStage = currentDeal.stage;
    if (oldStage === newStage) {
      return { success: true };
    }

    // Update stage
    await db.update(deals)
      .set({ stage: newStage, updatedAt: new Date() })
      .where(and(
        eq(deals.id, dealId),
        eq(deals.organizationId, session.organizationId)
      ));

    // Audit Trail: Create SYSTEM_LOG note
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: `Stage changed from ${oldStage} to ${newStage}`,
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'DEAL',
      linkedEntityId: dealId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteDeal(dealId: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    // Soft delete
    await db.update(deals)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(deals.id, dealId),
        eq(deals.organizationId, session.organizationId)
      ));

    // Audit Trail: Create SYSTEM_LOG note
    await db.insert(notes).values({
      organizationId: session.organizationId,
      content: 'Deal soft-deleted.',
      noteType: 'SYSTEM_LOG',
      linkedEntityType: 'DEAL',
      linkedEntityId: dealId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- TASKS ACTIONS ---

export async function getTasks(): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.tasks.findMany({
      where: and(
        eq(tasks.organizationId, session.organizationId),
        isNull(tasks.deletedAt)
      ),
      with: {
        assignedTo: true
      },
      orderBy: [desc(tasks.dueDate), desc(tasks.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createTask(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const dueDateRaw = formData.get('dueDate') as string;
    const priority = formData.get('priority') as string || 'MEDIUM';
    const status = formData.get('status') as string || 'TODO';
    const assignedToId = formData.get('assignedToId') as string || session.userId;
    const linkedEntityType = formData.get('linkedEntityType') as string;
    const linkedEntityId = formData.get('linkedEntityId') as string;

    if (!title) {
      return { success: false, error: 'Task title is required' };
    }

    if (assignedToId) {
      const user = await db.query.users.findFirst({
        where: and(eq(users.id, assignedToId), eq(users.organizationId, session.organizationId)),
      });
      if (!user) {
        throw new Error('Assigned user not found or does not belong to this organization');
      }
    }

    if (linkedEntityId && linkedEntityType) {
      if (linkedEntityType === 'CONTACT') {
        const contact = await db.query.contacts.findFirst({
          where: and(eq(contacts.id, linkedEntityId), eq(contacts.organizationId, session.organizationId)),
        });
        if (!contact) {
          throw new Error('Linked contact not found or does not belong to this organization');
        }
      } else if (linkedEntityType === 'LEAD') {
        const lead = await db.query.leads.findFirst({
          where: and(eq(leads.id, linkedEntityId), eq(leads.organizationId, session.organizationId)),
        });
        if (!lead) {
          throw new Error('Linked lead not found or does not belong to this organization');
        }
      } else if (linkedEntityType === 'DEAL') {
        const deal = await db.query.deals.findFirst({
          where: and(eq(deals.id, linkedEntityId), eq(deals.organizationId, session.organizationId)),
        });
        if (!deal) {
          throw new Error('Linked deal not found or does not belong to this organization');
        }
      }
    }

    const dueDate = dueDateRaw ? new Date(dueDateRaw) : null;

    await db.insert(tasks).values({
      organizationId: session.organizationId,
      assignedToId,
      title,
      description: description || null,
      dueDate,
      priority,
      status,
      linkedEntityType: linkedEntityType || null,
      linkedEntityId: linkedEntityId || null,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateTaskStatus(taskId: string, newStatus: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    await db.update(tasks)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(and(
        eq(tasks.id, taskId),
        eq(tasks.organizationId, session.organizationId)
      ));

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteTask(taskId: string): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    // Soft delete
    await db.update(tasks)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(tasks.id, taskId),
        eq(tasks.organizationId, session.organizationId)
      ));

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- ACTIVITIES / NOTES ACTIONS ---

export async function getTimeline(entityType: 'CONTACT' | 'LEAD' | 'DEAL', entityId: string): Promise<ActionResponse<any[]>> {
  try {
    const session = await getValidatedSession();
    const list = await db.query.notes.findMany({
      where: and(
        eq(notes.organizationId, session.organizationId),
        eq(notes.linkedEntityType, entityType),
        eq(notes.linkedEntityId, entityId)
      ),
      with: {
        author: true,
      },
      orderBy: [desc(notes.createdAt)],
    });
    return { success: true, data: list };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createNote(
  entityType: 'CONTACT' | 'LEAD' | 'DEAL',
  entityId: string,
  content: string,
  noteType: 'MANUAL' | 'AI_SUMMARY' = 'MANUAL'
): Promise<ActionResponse> {
  try {
    const session = await getValidatedSession();

    if (!content) {
      return { success: false, error: 'Note content is required' };
    }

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

    await db.insert(notes).values({
      organizationId: session.organizationId,
      authorId: session.userId,
      content,
      noteType,
      linkedEntityType: entityType,
      linkedEntityId: entityId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
