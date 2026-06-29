import React from 'react';
import { getSession } from '@/lib/session';
import { db, leads, deals, tasks } from '@/db';
import { eq, and, isNull, gte, lte } from 'drizzle-orm';
import OverviewDashboard from './OverviewDashboard';

export default async function DashboardPage() {
  const session = (await getSession())!;

  // 1. Fetch Active Leads with preloaded company details
  const activeLeads = await db.query.leads.findMany({
    where: and(
      eq(leads.organizationId, session.organizationId),
      isNull(leads.deletedAt)
    ),
    with: {
      contact: {
        with: {
          company: true,
        },
      },
    },
  });

  // 2. Fetch Active Deals for the Spotlight and Pipeline charts
  const activeDeals = await db.query.deals.findMany({
    where: and(
      eq(deals.organizationId, session.organizationId),
      isNull(deals.deletedAt)
    ),
    with: {
      contact: {
        with: {
          company: true,
        },
      },
      lead: true,
    },
  });

  // 3. Count Tasks due today (between 00:00:00 and 23:59:59)
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const todayTasks = await db.query.tasks.findMany({
    where: and(
      eq(tasks.organizationId, session.organizationId),
      eq(tasks.status, 'TODO'),
      isNull(tasks.deletedAt),
      gte(tasks.dueDate, startOfDay),
      lte(tasks.dueDate, endOfDay)
    ),
  });

  return (
    <OverviewDashboard
      userName={session.name || 'User'}
      leads={activeLeads}
      deals={activeDeals}
      openLeadsCount={activeLeads.filter((l) => l.status !== 'WON' && l.status !== 'LOST').length}
      tasksDueTodayCount={todayTasks.length}
    />
  );
}
