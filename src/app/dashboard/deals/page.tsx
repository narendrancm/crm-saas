import React from 'react';
import { getDeals, getContacts, getLeads } from '@/app/actions/crm';
import DealsKanban from './DealsKanban';

export default async function DealsPage() {
  const [dealsRes, contactsRes, leadsRes] = await Promise.all([
    getDeals(),
    getContacts(),
    getLeads(),
  ]);

  const dealsList = dealsRes.success ? (dealsRes.data || []) : [];
  const contactsList = contactsRes.success ? (contactsRes.data || []) : [];
  const leadsList = leadsRes.success ? (leadsRes.data || []) : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">Deals Pipeline</h1>
        <p className="text-slate-400 mt-2">
          Monitor opportunities across sales stages with visual drag-and-drop tracking.
        </p>
      </div>

      <DealsKanban
        initialDeals={dealsList}
        contacts={contactsList}
        leads={leadsList}
      />
    </div>
  );
}
