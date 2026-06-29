import React from 'react';
import { getLeads, getContacts, getCompanies } from '@/app/actions/crm';
import LeadsManager from './LeadsManager';

export default async function LeadsPage() {
  // Parallel DB requests
  const [leadsRes, contactsRes, companiesRes] = await Promise.all([
    getLeads(),
    getContacts(),
    getCompanies(),
  ]);

  const leadsList = leadsRes.success ? (leadsRes.data || []) : [];
  const contactsList = contactsRes.success ? (contactsRes.data || []) : [];
  const companiesList = companiesRes.success ? (companiesRes.data || []) : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">Leads & Contacts</h1>
        <p className="text-slate-400 mt-2">
          Track opportunities, manage communications, and organize contact details.
        </p>
      </div>

      <LeadsManager
        initialLeads={leadsList}
        initialContacts={contactsList}
        companies={companiesList}
      />
    </div>
  );
}
