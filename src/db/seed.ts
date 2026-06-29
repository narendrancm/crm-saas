import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function main() {
  console.log('🌱 Starting database seeding...');

  try {
    // Dynamically import database client and schemas to resolve environment variables first
    const { db } = await import('./index');
    const { 
      organizations: orgTable, 
      users: userTable, 
      companies: companyTable, 
      contacts: contactTable, 
      leads: leadTable, 
      deals: dealTable, 
      tasks: taskTable, 
      notes: noteTable, 
      invites: inviteTable 
    } = await import('./schema');

    const { 
      organizations, 
      users, 
      companies, 
      contacts, 
      leads, 
      deals, 
      tasks, 
      notes, 
      invites 
    } = await import('./seed-data');

    const bcrypt = await import('bcryptjs');

    // 1. Clean existing records in reverse dependency order
    console.log('🧹 Clearing existing table rows...');
    await db.delete(inviteTable);
    await db.delete(noteTable);
    await db.delete(taskTable);
    await db.delete(dealTable);
    await db.delete(leadTable);
    await db.delete(contactTable);
    await db.delete(companyTable);
    await db.delete(userTable);
    await db.delete(orgTable);

    // 2. Hash common password "Password123!" for the seed users to allow login
    console.log('🔑 Hashing seed user passwords...');
    const hashedPwd = await bcrypt.default.hash('Password123!', 10);

    // 3. Insert Organizations
    console.log('🏢 Inserting organizations...');
    for (const org of organizations) {
      await db.insert(orgTable).values({
        ...org,
        createdAt: new Date(org.createdAt),
        updatedAt: new Date(org.updatedAt),
      });
    }

    // 4. Insert Users
    console.log('👥 Inserting users...');
    for (const u of users) {
      await db.insert(userTable).values({
        id: u.id,
        organizationId: u.organizationId,
        name: u.name,
        email: u.email,
        passwordHash: hashedPwd,
        role: u.role as 'ADMIN' | 'MEMBER',
        createdAt: new Date(u.createdAt),
        updatedAt: new Date(u.updatedAt),
      });
    }

    // 5. Insert Companies
    console.log('🏢 Inserting companies...');
    for (const c of companies) {
      await db.insert(companyTable).values({
        ...c,
        createdAt: new Date(c.createdAt),
        updatedAt: new Date(c.updatedAt),
      });
    }

    // 6. Insert Contacts
    console.log('👤 Inserting contacts...');
    for (const ct of contacts) {
      await db.insert(contactTable).values({
        ...ct,
        createdAt: new Date(ct.createdAt),
        updatedAt: new Date(ct.updatedAt),
        deletedAt: ct.deletedAt ? new Date(ct.deletedAt) : null,
      });
    }

    // 7. Insert Leads
    console.log('📈 Inserting leads...');
    for (const l of leads) {
      await db.insert(leadTable).values({
        id: l.id,
        organizationId: l.organizationId,
        contactId: l.contactId,
        title: l.title,
        status: l.status as 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'WON' | 'LOST',
        source: l.source,
        value: String(l.value),
        confidence: l.confidence,
        createdAt: new Date(l.createdAt),
        updatedAt: new Date(l.updatedAt),
      });
    }

    // 8. Insert Deals
    console.log('💼 Inserting deals...');
    for (const d of deals) {
      await db.insert(dealTable).values({
        id: d.id,
        organizationId: d.organizationId,
        contactId: d.contactId,
        leadId: d.leadId,
        title: d.title,
        value: String(d.value),
        stage: d.stage as 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST',
        expectedCloseDate: d.expectedCloseDate ? new Date(d.expectedCloseDate) : null,
        createdAt: new Date(d.createdAt),
        updatedAt: new Date(d.updatedAt),
        deletedAt: d.deletedAt ? new Date(d.deletedAt) : null,
      });
    }

    // 9. Insert Tasks
    console.log('✅ Inserting tasks...');
    for (const t of tasks) {
      await db.insert(taskTable).values({
        id: t.id,
        organizationId: t.organizationId,
        assignedToId: t.assignedToId,
        title: t.title,
        description: t.description,
        dueDate: new Date(t.dueDate),
        status: t.status as 'TODO' | 'IN_PROGRESS' | 'COMPLETED',
        priority: t.priority as 'LOW' | 'MEDIUM' | 'HIGH',
        linkedEntityType: t.linkedEntityType as 'CONTACT' | 'LEAD' | 'DEAL',
        linkedEntityId: t.linkedEntityId,
        createdAt: new Date(t.createdAt),
        updatedAt: new Date(t.updatedAt),
      });
    }

    // 10. Insert Notes
    console.log('📝 Inserting notes...');
    for (const n of notes) {
      await db.insert(noteTable).values({
        id: n.id,
        organizationId: n.organizationId,
        authorId: n.authorId,
        content: n.content,
        noteType: n.noteType as 'MANUAL' | 'SYSTEM_LOG' | 'AI_SUMMARY',
        linkedEntityType: n.linkedEntityType as 'CONTACT' | 'LEAD' | 'DEAL',
        linkedEntityId: n.linkedEntityId,
        createdAt: new Date(n.createdAt),
      });
    }

    // 11. Insert Invites
    console.log('✉️ Inserting invites...');
    for (const inv of invites) {
      await db.insert(inviteTable).values({
        id: inv.id,
        organizationId: inv.organizationId,
        email: inv.email,
        role: inv.role as 'ADMIN' | 'MEMBER',
        token: inv.token,
        status: inv.status as 'PENDING' | 'ACCEPTED' | 'EXPIRED',
        invitedById: inv.invitedBy,
        expiresAt: new Date(inv.expiresAt),
        createdAt: new Date(inv.createdAt),
      });
    }

    console.log('🎉 Seeding successfully completed!');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

main();
