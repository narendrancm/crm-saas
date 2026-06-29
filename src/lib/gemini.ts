import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

// Safely initialize the Google Gen AI client
export const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// Helper to check if AI is available
export function isAiAvailable() {
  return ai !== null;
}

export interface AIResponseMetadata {
  inputTokens: number;
  outputTokens: number;
}

// --- 1. AI EMAIL DRAFTING ---
export interface EmailDraftResult {
  text: string;
  isAiGenerated: boolean;
  isMock?: boolean;
  reason?: string;
  usage?: AIResponseMetadata;
}

export async function generateEmailDraft(
  contactName: string,
  jobTitle: string | null,
  companyName: string | null,
  timelineContext: string,
  userIntent: string
): Promise<EmailDraftResult> {
  const prompt = `
    You are an advanced AI assistant for AuraCRM. Write a professional, personalized email to a client contact.
    
    Contact Details:
    - Name: ${contactName}
    - Job Title: ${jobTitle || 'N/A'}
    - Company: ${companyName || 'N/A'}
    
    Activity History / Timeline Context:
    ${timelineContext}
    
    User's Writing Goal/Intent:
    "${userIntent}"
    
    Instructions:
    - Write a compelling subject line first, prefixed with "Subject: ".
    - Leave one line empty, then write the body of the email.
    - Match the professional and contextual tone appropriate for solo freelancers and small teams.
    - Refer to timeline highlights (like previous meetings, deals, or inquiries) naturally.
    - End with a professional sign-off but leave the sender name placeholders (e.g. "[Your Name]").
    - Do NOT output any other text or markdown markers. Only output the Subject and the Body.
  `;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      const text = response.text || 'Failed to generate email content.';
      const inputTokens = response.usageMetadata?.promptTokenCount || 0;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
      return {
        text,
        isAiGenerated: true,
        usage: { inputTokens, outputTokens }
      };
    } catch (error) {
      console.error('Gemini generateEmailDraft error:', error);
      throw error; // Fail loudly
    }
  }

  // If GEMINI_API_KEY is not set (mock mode)
  return {
    text: `Subject: Following up on our discussion - AuraCRM

Dear ${contactName},

Hope this email finds you well. 

I'm following up on our recent conversation regarding ${userIntent || 'our proposal'}. Based on our previous interactions, I believe we are positioned to support your goals. 

Please let me know if you have 10 minutes to sync this week to align on the next steps.

Best regards,
[Your Name]`,
    isAiGenerated: false,
    isMock: true,
    reason: "AI unavailable: no API key configured"
  };
}

// --- 2. AI LEAD SCORING ---
export interface LeadScoreResult {
  score: number | null;
  explanation: string[];
  isAiGenerated: boolean;
  isMock?: boolean;
  reason?: string;
  usage?: AIResponseMetadata;
}

export async function scoreLead(
  leadTitle: string,
  value: number,
  source: string | null,
  timelineContext: string
): Promise<LeadScoreResult> {
  const prompt = `
    You are an expert sales analyst for AuraCRM. Evaluate the following lead and assign a numeric lead score between 0 and 100 representing sales closure likelihood, and provide brief bullet-point justifications.
    
    Lead details:
    - Title: ${leadTitle}
    - Value: $${value}
    - Source: ${source || 'Unknown'}
    
    Timeline Context (Notes & logs):
    ${timelineContext}
    
    Instructions:
    - Output EXACTLY a valid JSON object matching the schema below. No markdown fences, no wrapping text.
    
    JSON Schema:
    {
      "score": number, // an integer from 0 to 100
      "explanation": string[] // list of 2 or 3 short bullet justifications (max 12 words per bullet)
    }
  `;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      const text = response.text?.trim() || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(cleanJson);
      const inputTokens = response.usageMetadata?.promptTokenCount || 0;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
      return {
        score: typeof result.score === 'number' ? result.score : 50,
        explanation: Array.isArray(result.explanation) ? result.explanation : [],
        isAiGenerated: true,
        usage: { inputTokens, outputTokens }
      };
    } catch (error) {
      console.error('Gemini scoreLead error:', error);
      throw error; // Fail loudly
    }
  }

  // If GEMINI_API_KEY is not set (mock mode)
  return {
    score: null,
    explanation: [
      'Active timeline engagement with logged activity.',
      `Healthy deal value profile at $${value.toLocaleString()}.`,
      'Opportunity channel shows qualified progression.'
    ],
    isAiGenerated: false,
    isMock: true,
    reason: "AI unavailable: no API key configured"
  };
}

// --- 3. CALL / MEETING SUMMARIZATION ---
export interface SummarizeResult {
  summary: string | null;
  actionItems: string[];
  suggestedStatus?: string;
  isAiGenerated: boolean;
  isMock?: boolean;
  reason?: string;
  usage?: AIResponseMetadata;
}

export async function summarizeTranscript(transcript: string): Promise<SummarizeResult> {
  const prompt = `
    You are an AI meeting assistant for AuraCRM. Summarize the following call transcript or raw text notes, extract action items, and suggest an updated lead pipeline status.
    
    Raw text:
    "${transcript}"
    
    Instructions:
    - Output EXACTLY a valid JSON object matching the schema below. No markdown formatting, no wrapping text.
    
    JSON Schema:
    {
      "summary": "1 or 2 sentence short summary of what was agreed",
      "actionItems": [
        "Concise actionable task 1 (start with action verb)",
        "Concise actionable task 2 (start with action verb)"
      ],
      "suggestedStatus": "CONTACTED" // Must be one of: 'CONTACTED', 'QUALIFIED', 'WON', 'LOST'
    }
  `;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      const text = response.text?.trim() || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(cleanJson);
      const inputTokens = response.usageMetadata?.promptTokenCount || 0;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
      return {
        summary: result.summary || '',
        actionItems: Array.isArray(result.actionItems) ? result.actionItems : [],
        suggestedStatus: result.suggestedStatus,
        isAiGenerated: true,
        usage: { inputTokens, outputTokens }
      };
    } catch (error) {
      console.error('Gemini summarizeTranscript error:', error);
      throw error; // Fail loudly
    }
  }

  // If GEMINI_API_KEY is not set (mock mode)
  return {
    summary: null,
    actionItems: [
      'Prepare redesign cost projection options',
      'Follow up on Thursday afternoon'
    ],
    suggestedStatus: 'QUALIFIED',
    isAiGenerated: false,
    isMock: true,
    reason: "AI unavailable: no API key configured"
  };
}

// --- 4. NATURAL LANGUAGE SEARCH TRANSLATION ---
export interface SearchFilterResult {
  table: 'leads' | 'contacts' | 'deals' | 'tasks' | 'companies' | null;
  filters: Array<{
    field: string;
    operator: string;
    value: string | number;
  }>;
  isAiGenerated: boolean;
  isMock?: boolean;
  reason?: string;
  usage?: AIResponseMetadata;
}

export async function translateSearchQuery(query: string): Promise<SearchFilterResult> {
  const prompt = `
    You are a Natural Language SQL translator for AuraCRM. Parse the user's natural query and map it to a structured table and column filter set.
    
    Available tables and fields:
    1. "leads" -> fields: ["title", "status", "value", "confidence", "source"]
    2. "contacts" -> fields: ["firstName", "lastName", "email", "phone", "jobTitle"]
    3. "deals" -> fields: ["title", "stage", "value"]
    4. "tasks" -> fields: ["title", "description", "status", "priority"]
    5. "companies" -> fields: ["name", "domain", "industry"]
    
    User Query:
    "${query}"
    
    Instructions:
    - Choose the single most appropriate table to query.
    - Construct filter arrays. Use 'contains' operator for text/keyword matches. Use 'gt' / 'lt' for numeric values.
    - Output EXACTLY a valid JSON object matching the schema below. Do not wrap in markdown fences.
    
    JSON Schema:
    {
      "table": "leads" | "contacts" | "deals" | "tasks" | "companies",
      "filters": [
        {
          "field": "string", // column name matching the table fields exactly
          "operator": "eq" | "ne" | "gt" | "lt" | "contains",
          "value": "string or number"
        }
      ]
    }
  `;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      const text = response.text?.trim() || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(cleanJson);
      const inputTokens = response.usageMetadata?.promptTokenCount || 0;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
      return {
        table: result.table,
        filters: Array.isArray(result.filters) ? result.filters : [],
        isAiGenerated: true,
        usage: { inputTokens, outputTokens }
      };
    } catch (error) {
      console.error('Gemini translateSearchQuery error:', error);
      throw error; // Fail loudly
    }
  }

  // If GEMINI_API_KEY is not set (mock mode)
  const lower = query.toLowerCase();
  let table: 'leads' | 'contacts' | 'deals' | 'tasks' | 'companies' = 'leads';
  let field = 'title';
  let term = query.replace(/lead|show|list/gi, '').trim();

  if (lower.includes('contact') || lower.includes('people') || lower.includes('person')) {
    table = 'contacts';
    field = 'firstName';
    term = query.replace(/contact|people|person|show|list/gi, '').trim();
  } else if (lower.includes('company') || lower.includes('companies') || lower.includes('client')) {
    table = 'companies';
    field = 'name';
    term = query.replace(/company|companies|client|show|list/gi, '').trim();
  } else if (lower.includes('task') || lower.includes('todo') || lower.includes('remind')) {
    table = 'tasks';
    field = 'title';
    term = query.replace(/task|todo|remind|show|list/gi, '').trim();
  } else if (lower.includes('deal') || lower.includes('pipeline') || lower.includes('quote')) {
    table = 'deals';
    field = 'title';
    term = query.replace(/deal|pipeline|quote|show|list/gi, '').trim();
  }

  return {
    table,
    filters: [{ field, operator: 'contains', value: term }],
    isAiGenerated: false,
    isMock: true,
    reason: "AI unavailable: no API key configured"
  };
}
