import { pgTable, uuid, text, integer, numeric, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 1. ORGANIZATIONS (Tenant table)
export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  plan: text('plan').default('free').notNull(), // 'free', 'pro'
  stripeCustomerId: text('stripe_customer_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. USERS
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  name: text('name'),
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').default('MEMBER').notNull(), // 'ADMIN', 'MEMBER'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. COMPANIES (First-class Entity)
export const companies = pgTable('companies', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  name: text('name').notNull(),
  domain: text('domain'), // e.g. "google.com"
  industry: text('industry'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. CONTACTS
export const contacts = pgTable('contacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  companyId: uuid('company_id').references(() => companies.id), // Nullable link to company
  firstName: text('first_name').notNull(),
  lastName: text('last_name'),
  email: text('email'),
  phone: text('phone'),
  jobTitle: text('job_title'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // Soft delete
});

// 5. LEADS
export const leads = pgTable('leads', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  contactId: uuid('contact_id').references(() => contacts.id),
  title: text('title').notNull(), // e.g. "Acme Corp Web Redesign"
  status: text('status').default('NEW').notNull(), // 'NEW', 'CONTACTED', 'QUALIFIED', 'LOST', 'WON'
  source: text('source'), // 'WEBSITE', 'REFERRAL', 'LINKEDIN', etc.
  value: numeric('value', { precision: 12, scale: 2 }).default('0.00').notNull(),
  confidence: integer('confidence').default(50).notNull(), // 0 to 100 percentage
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // Soft delete
});

// 6. DEALS
export const deals = pgTable('deals', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  contactId: uuid('contact_id').references(() => contacts.id).notNull(),
  leadId: uuid('lead_id').references(() => leads.id),
  title: text('title').notNull(),
  value: numeric('value', { precision: 12, scale: 2 }).notNull(),
  stage: text('stage').default('PROPOSAL').notNull(), // 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'
  expectedCloseDate: timestamp('expected_close_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // Soft delete
});

// 7. TASKS
export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  assignedToId: uuid('assigned_to_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  dueDate: timestamp('due_date'),
  status: text('status').default('TODO').notNull(), // 'TODO', 'IN_PROGRESS', 'COMPLETED'
  priority: text('priority').default('MEDIUM').notNull(), // 'LOW', 'MEDIUM', 'HIGH'
  linkedEntityType: text('linked_entity_type'), // 'CONTACT', 'LEAD', 'DEAL'
  linkedEntityId: uuid('linked_entity_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // Soft delete
});

// 8. NOTES (Activities & Audit logs)
export const notes = pgTable('notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  authorId: uuid('author_id').references(() => users.id), // Nullable for SYSTEM_LOG
  content: text('content').notNull(),
  noteType: text('note_type').default('MANUAL').notNull(), // 'MANUAL', 'AI_SUMMARY', 'SYSTEM_LOG'
  linkedEntityType: text('linked_entity_type').notNull(), // 'CONTACT', 'LEAD', 'DEAL'
  linkedEntityId: uuid('linked_entity_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. INVITES (Team collaboration)
export const invites = pgTable('invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  email: text('email').notNull(),
  role: text('role').default('MEMBER').notNull(), // 'ADMIN', 'MEMBER'
  token: text('token').unique().notNull(),
  status: text('status').default('PENDING').notNull(), // 'PENDING', 'ACCEPTED', 'EXPIRED'
  invitedById: uuid('invited_by_id').references(() => users.id).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. AI USAGE (Enforcement and Cost Tracking)
export const aiUsage = pgTable('ai_usage', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  feature: text('feature').notNull(), // 'LEAD_SCORE' | 'EMAIL_DRAFT' | 'MEETING_SUMMARY' | 'NL_SEARCH'
  inputTokens: integer('input_tokens').notNull(),
  outputTokens: integer('output_tokens').notNull(),
  estimatedCostUsd: numeric('estimated_cost_usd', { precision: 12, scale: 6 }).default('0.000000').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- RELATION RELATIONSHIPS ---

export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  companies: many(companies),
  contacts: many(contacts),
  leads: many(leads),
  deals: many(deals),
  tasks: many(tasks),
  notes: many(notes),
  invites: many(invites),
  aiUsages: many(aiUsage),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  tasks: many(tasks),
  notes: many(notes),
  sentInvites: many(invites),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [companies.organizationId],
    references: [organizations.id],
  }),
  contacts: many(contacts),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [contacts.organizationId],
    references: [organizations.id],
  }),
  company: one(companies, {
    fields: [contacts.companyId],
    references: [companies.id],
  }),
  leads: many(leads),
  deals: many(deals),
}));

export const leadsRelations = relations(leads, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [leads.organizationId],
    references: [organizations.id],
  }),
  contact: one(contacts, {
    fields: [leads.contactId],
    references: [contacts.id],
  }),
  deals: many(deals),
}));

export const dealsRelations = relations(deals, ({ one }) => ({
  organization: one(organizations, {
    fields: [deals.organizationId],
    references: [organizations.id],
  }),
  contact: one(contacts, {
    fields: [deals.contactId],
    references: [contacts.id],
  }),
  lead: one(leads, {
    fields: [deals.leadId],
    references: [leads.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  organization: one(organizations, {
    fields: [tasks.organizationId],
    references: [organizations.id],
  }),
  assignedTo: one(users, {
    fields: [tasks.assignedToId],
    references: [users.id],
  }),
}));

export const notesRelations = relations(notes, ({ one }) => ({
  organization: one(organizations, {
    fields: [notes.organizationId],
    references: [organizations.id],
  }),
  author: one(users, {
    fields: [notes.authorId],
    references: [users.id],
  }),
}));

export const invitesRelations = relations(invites, ({ one }) => ({
  organization: one(organizations, {
    fields: [invites.organizationId],
    references: [organizations.id],
  }),
  invitedBy: one(users, {
    fields: [invites.invitedById],
    references: [users.id],
  }),
}));

export const aiUsageRelations = relations(aiUsage, ({ one }) => ({
  organization: one(organizations, {
    fields: [aiUsage.organizationId],
    references: [organizations.id],
  }),
  user: one(users, {
    fields: [aiUsage.userId],
    references: [users.id],
  }),
}));
