'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  createLead, 
  updateLeadStatus, 
  deleteLead, 
  createContact, 
  deleteContact,
  getTimeline,
  createNote
} from '@/app/actions/crm';
import {
  calculateLeadScore,
  draftContactEmail,
  sendContactEmail,
  summarizeMeetingTranscript
} from '@/app/actions/ai';

interface LeadsManagerProps {
  initialLeads: any[];
  initialContacts: any[];
  companies: any[];
}

export default function LeadsManager({ initialLeads, initialContacts, companies }: LeadsManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'leads' | 'contacts'>('leads');
  
  // Modals & Panels State
  const [showAddLead, setShowAddLead] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<{ type: 'LEAD' | 'CONTACT'; id: string; name: string } | null>(null);
  
  // Timeline State
  const [timelineNotes, setTimelineNotes] = useState<any[]>([]);
  const [noteContent, setNoteContent] = useState('');
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  // AI & Email States
  const [scoringLeadId, setScoringLeadId] = useState<string | null>(null);
  const [timelineTab, setTimelineTab] = useState<'notes' | 'summarizer' | 'email'>('notes');
  const [summarizerTranscript, setSummarizerTranscript] = useState('');
  const [emailIntent, setEmailIntent] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftingEmail, setDraftingEmail] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [summarizingCall, setSummarizingCall] = useState(false);

  // Errors & Loaders
  const [actionError, setActionError] = useState<string | null>(null);

  // --- CSV EXPORT HANDLERS ---
  const exportLeadsToCSV = () => {
    const headers = ['Opportunity Title', 'Deal Value', 'Status', 'Source', 'Confidence (%)', 'Contact Name', 'Company Name', 'Created At'];
    const keys = ['title', 'value', 'status', 'source', 'confidence', 'contact', 'companyName', 'createdAt'];
    
    const flatData = initialLeads.map(l => ({
      title: l.title,
      value: l.value,
      status: l.status,
      source: l.source || '',
      confidence: `${l.confidence}%`,
      contact: l.contact ? `${l.contact.firstName} ${l.contact.lastName || ''}`.trim() : '',
      companyName: l.contact?.company ? l.contact.company.name : '',
      createdAt: new Date(l.createdAt).toLocaleDateString()
    }));

    const csvContent = convertToCSV(flatData, headers, keys);
    downloadCSV(csvContent, `leads_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const exportContactsToCSV = () => {
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Job Title', 'Company Name', 'Created At'];
    const keys = ['firstName', 'lastName', 'email', 'phone', 'jobTitle', 'companyName', 'createdAt'];

    const flatData = initialContacts.map(c => ({
      firstName: c.firstName,
      lastName: c.lastName || '',
      email: c.email || '',
      phone: c.phone || '',
      jobTitle: c.jobTitle || '',
      companyName: c.company ? c.company.name : '',
      createdAt: new Date(c.createdAt).toLocaleDateString()
    }));

    const csvContent = convertToCSV(flatData, headers, keys);
    downloadCSV(csvContent, `contacts_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // --- ACTIONS ---

  const handleCreateLead = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createLead(formData);
    if (result.success) {
      setShowAddLead(false);
      router.refresh();
    } else {
      setActionError(result.error || 'Failed to create lead');
    }
  };

  const handleCreateContact = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createContact(formData);
    if (result.success) {
      setShowAddContact(false);
      router.refresh();
    } else {
      setActionError(result.error || 'Failed to create contact');
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    const result = await updateLeadStatus(leadId, newStatus);
    if (result.success) {
      router.refresh();
      // If the timeline is open for this lead, reload the timeline to show the SYSTEM_LOG audit note
      if (selectedEntity && selectedEntity.type === 'LEAD' && selectedEntity.id === leadId) {
        loadTimeline('LEAD', leadId);
      }
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (confirm('Are you sure you want to delete this lead?')) {
      const result = await deleteLead(leadId);
      if (result.success) {
        if (selectedEntity && selectedEntity.id === leadId) {
          setSelectedEntity(null);
        }
        router.refresh();
      }
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (confirm('Are you sure you want to delete this contact?')) {
      const result = await deleteContact(contactId);
      if (result.success) {
        if (selectedEntity && selectedEntity.id === contactId) {
          setSelectedEntity(null);
        }
        router.refresh();
      }
    }
  };

  const loadTimeline = async (type: 'LEAD' | 'CONTACT', id: string) => {
    setLoadingTimeline(true);
    const result = await getTimeline(type, id);
    if (result.success) {
      setTimelineNotes(result.data || []);
    }
    setLoadingTimeline(false);
  };

  const openTimeline = (type: 'LEAD' | 'CONTACT', id: string, name: string) => {
    setSelectedEntity({ type, id, name });
    loadTimeline(type, id);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntity || !noteContent.trim()) return;

    const result = await createNote(selectedEntity.type, selectedEntity.id, noteContent);
    if (result.success) {
      setNoteContent('');
      loadTimeline(selectedEntity.type, selectedEntity.id);
    }
  };

  const handleScoreLead = async (leadId: string) => {
    setScoringLeadId(leadId);
    const result = await calculateLeadScore(leadId);
    if (result.success) {
      router.refresh();
      if (selectedEntity && selectedEntity.type === 'LEAD' && selectedEntity.id === leadId) {
        loadTimeline('LEAD', leadId);
      }
    } else {
      alert(result.error || 'Failed to calculate lead score');
    }
    setScoringLeadId(null);
  };

  const handleSummarizeCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntity || !summarizerTranscript.trim()) return;

    setSummarizingCall(true);
    const result = await summarizeMeetingTranscript(selectedEntity.type, selectedEntity.id, summarizerTranscript);
    if (result.success) {
      setSummarizerTranscript('');
      loadTimeline(selectedEntity.type, selectedEntity.id);
      router.refresh();
    } else {
      alert(result.error || 'Failed to summarize call');
    }
    setSummarizingCall(false);
  };

  const handleDraftEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntity || !emailIntent.trim()) return;

    setDraftingEmail(true);
    const result = await draftContactEmail(selectedEntity.id, emailIntent);
    if (result.success && result.data) {
      setDraftSubject(result.data.subject);
      setDraftBody(result.data.body);
    } else {
      alert(result.error || 'Failed to draft email');
    }
    setDraftingEmail(false);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntity || !draftSubject.trim() || !draftBody.trim()) return;

    setSendingEmail(true);
    const result = await sendContactEmail(selectedEntity.id, draftSubject, draftBody);
    if (result.success) {
      setDraftSubject('');
      setDraftBody('');
      setEmailIntent('');
      setTimelineTab('notes');
      loadTimeline(selectedEntity.type, selectedEntity.id);
      alert('Email sent successfully!');
    } else {
      alert(result.error || 'Failed to send email');
    }
    setSendingEmail(false);
  };

  return (
    <div className="relative">
      {/* Tabs Selector */}
      <div className="flex border-b border-slate-900 mb-6 gap-2">
        <button
          onClick={() => { setActiveTab('leads'); setActionError(null); }}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'leads'
              ? 'border-violet-500 text-violet-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Pipeline Leads
        </button>
        <button
          onClick={() => { setActiveTab('contacts'); setActionError(null); }}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'contacts'
              ? 'border-violet-500 text-violet-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Contacts Directory
        </button>
      </div>

      {actionError && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {actionError}
        </div>
      )}

      {/* --- LEADS TAB --- */}
      {activeTab === 'leads' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white">Active Opportunities</h2>
            <div className="flex gap-2">
              <button
                onClick={exportLeadsToCSV}
                className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export CSV
              </button>
              <button
                onClick={() => setShowAddLead(true)}
                className="py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer"
              >
                + Create Lead
              </button>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6 overflow-hidden">
            {initialLeads.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                No active leads found. Click "Create Lead" above to register an opportunity.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3 px-4">Opportunity</th>
                      <th className="py-3 px-4">Contact Person</th>
                      <th className="py-3 px-4">Deal Value</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Pipeline Status</th>
                      <th className="py-3 px-4">Confidence / AI Score</th>
                      <th className="py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/60">
                    {initialLeads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-800/10 transition-colors group">
                        <td className="py-4 px-4 font-semibold text-white">
                          <button
                            onClick={() => openTimeline('LEAD', lead.id, lead.title)}
                            className="hover:underline text-left cursor-pointer text-violet-400 hover:text-violet-300"
                          >
                            {lead.title}
                          </button>
                        </td>
                        <td className="py-4 px-4 text-slate-400">
                          {lead.contact ? (
                            <span>
                              {lead.contact.firstName} {lead.contact.lastName}{' '}
                              {lead.contact.company && (
                                <span className="text-xs text-slate-600">({lead.contact.company.name})</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-4 px-4 font-mono font-medium">${parseFloat(lead.value).toLocaleString()}</td>
                        <td className="py-4 px-4 text-xs">
                          {lead.source ? (
                            <span className="bg-slate-850 border border-slate-800 px-2 py-0.5 rounded text-slate-400">
                              {lead.source}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <select
                            value={lead.status}
                            onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                            className="bg-[#0f111c] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300 focus:outline-none focus:border-violet-500 cursor-pointer"
                          >
                            <option value="NEW">New</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="QUALIFIED">Qualified</option>
                            <option value="WON">Won (Closed)</option>
                            <option value="LOST">Lost (Closed)</option>
                          </select>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1.5">
                            <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${lead.confidence}%` }} />
                            </div>
                            <span className="text-xs font-medium text-slate-400">{lead.confidence}%</span>
                            <button
                              onClick={() => handleScoreLead(lead.id)}
                              disabled={scoringLeadId === lead.id}
                              className="p-1 hover:text-violet-300 text-[10px] bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 border border-violet-500/20 rounded-md font-semibold cursor-pointer ml-1.5 flex items-center gap-0.5"
                              title="Recalculate AI Score"
                            >
                              {scoringLeadId === lead.id ? (
                                <svg className="animate-spin h-3 w-3 text-violet-400" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                              ) : '✨ Score'}
                            </button>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex gap-2 opacity-50 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => openTimeline('LEAD', lead.id, lead.title)}
                              className="p-1 hover:text-violet-400 cursor-pointer"
                              title="Timeline & Logs"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteLead(lead.id)}
                              className="p-1 hover:text-red-400 cursor-pointer"
                              title="Delete Lead"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- CONTACTS TAB --- */}
      {activeTab === 'contacts' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white">Contacts Directory</h2>
            <div className="flex gap-2">
              <button
                onClick={exportContactsToCSV}
                className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export CSV
              </button>
              <button
                onClick={() => setShowAddContact(true)}
                className="py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer"
              >
                + Create Contact
              </button>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6 overflow-hidden">
            {initialContacts.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                No contacts registered yet. Click "Create Contact" above to add your first customer contact.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Company</th>
                      <th className="py-3 px-4">Title</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/60">
                    {initialContacts.map((contact) => (
                      <tr key={contact.id} className="hover:bg-slate-800/10 transition-colors group">
                        <td className="py-4 px-4 font-semibold text-white">
                          <button
                            onClick={() => openTimeline('CONTACT', contact.id, `${contact.firstName} ${contact.lastName || ''}`)}
                            className="hover:underline text-left cursor-pointer text-violet-400 hover:text-violet-300"
                          >
                            {contact.firstName} {contact.lastName}
                          </button>
                        </td>
                        <td className="py-4 px-4 text-slate-400">
                          {contact.company ? (
                            <span className="font-medium text-slate-300">{contact.company.name}</span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-400">
                          {contact.jobTitle || <span className="text-slate-600">—</span>}
                        </td>
                        <td className="py-4 px-4 font-mono text-xs">{contact.email || <span className="text-slate-600">—</span>}</td>
                        <td className="py-4 px-4 text-xs">{contact.phone || <span className="text-slate-600">—</span>}</td>
                        <td className="py-4 px-4">
                          <div className="flex gap-2 opacity-50 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => openTimeline('CONTACT', contact.id, `${contact.firstName} ${contact.lastName || ''}`)}
                              className="p-1 hover:text-violet-400 cursor-pointer"
                              title="Timeline & Logs"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteContact(contact.id)}
                              className="p-1 hover:text-red-400 cursor-pointer"
                              title="Delete Contact"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- ADD LEAD MODAL DIALOG --- */}
      {showAddLead && (
        <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass rounded-2xl border border-slate-800 p-6 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-4">
              <h3 className="text-lg font-bold text-white">Create New Opportunity</h3>
              <button onClick={() => setShowAddLead(false)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCreateLead} className="space-y-4 overflow-y-auto flex-1 pr-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Lead Opportunity Title
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Acme Redesign Deal"
                  className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Value ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="value"
                    required
                    placeholder="e.g. 5000"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Confidence (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    name="confidence"
                    defaultValue="50"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    name="status"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="NEW">New</option>
                    <option value="CONTACTED">Contacted</option>
                    <option value="QUALIFIED">Qualified</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Source
                  </label>
                  <input
                    type="text"
                    name="source"
                    placeholder="e.g. LinkedIn, Website"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Link Contact Person
                </label>
                <select
                  name="contactId"
                  className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                >
                  <option value="">No linked contact</option>
                  {initialContacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} {c.company ? `(${c.company.name})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => setShowAddLead(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-slate-900 text-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Save Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD CONTACT MODAL DIALOG --- */}
      {showAddContact && (
        <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass rounded-2xl border border-slate-800 p-6 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-4">
              <h3 className="text-lg font-bold text-white">Create New Contact</h3>
              <button onClick={() => setShowAddContact(false)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCreateContact} className="space-y-4 overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    required
                    placeholder="Jane"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    placeholder="Doe"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    placeholder="jane.doe@client.com"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    name="phone"
                    placeholder="+1 (555) 019-2834"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Job Title
                  </label>
                  <input
                    type="text"
                    name="jobTitle"
                    placeholder="VP Marketing"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Link Company Account
                  </label>
                  <select
                    name="companyId"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="">No linked company</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => setShowAddContact(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-slate-900 text-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- TIMELINE / ACTIVITY SLIDE-OUT PANEL --- */}
      {selectedEntity && (
        <div className="fixed inset-y-0 right-0 w-full md:w-96 bg-[#0a0c16] border-l border-slate-900 shadow-2xl z-40 flex flex-col glass">
          {/* Header */}
          <div className="p-6 border-b border-slate-900 flex justify-between items-center">
            <div>
              <span className="text-[10px] text-violet-400 uppercase tracking-wider font-bold">
                {selectedEntity.type} Activity Timeline
              </span>
              <h3 className="text-lg font-bold text-white mt-1 truncate max-w-[220px]">
                {selectedEntity.name}
              </h3>
            </div>
            <button
              onClick={() => setSelectedEntity(null)}
              className="p-1.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Timeline Feed */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {loadingTimeline ? (
              <div className="h-full flex items-center justify-center text-slate-500">
                <svg className="animate-spin h-6 w-6 text-violet-400" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
            ) : timelineNotes.length === 0 ? (
              <div className="text-center py-12 text-slate-600 text-sm">
                No logs or notes recorded for this entity. Make notes below!
              </div>
            ) : (
              <div className="space-y-4">
                {timelineNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`p-4 rounded-xl border ${
                      note.noteType === 'SYSTEM_LOG'
                        ? 'bg-slate-950/40 border-slate-900/60 text-slate-400'
                        : 'bg-violet-950/10 border-violet-900/10 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                        note.noteType === 'SYSTEM_LOG'
                          ? 'bg-slate-800/80 text-slate-500'
                          : 'bg-violet-500/15 text-violet-400'
                      }`}>
                        {note.noteType}
                      </span>
                      <span className="text-[9px] text-slate-500">
                        {new Date(note.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed font-sans">{note.content}</p>
                    {note.author && (
                      <div className="text-[10px] text-slate-500 mt-2 text-right">
                        — {note.author.name || note.author.email}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tab Selector inside Drawer */}
          <div className="flex border-t border-slate-900 bg-[#07080e]/50 text-center">
            <button
              onClick={() => { setTimelineTab('notes'); setActionError(null); }}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                timelineTab === 'notes' ? 'border-violet-500 text-violet-400 bg-violet-500/5' : 'border-transparent text-slate-500 hover:text-slate-400'
              }`}
            >
              Notes
            </button>
            <button
              onClick={() => { setTimelineTab('summarizer'); setActionError(null); }}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                timelineTab === 'summarizer' ? 'border-violet-500 text-violet-400 bg-violet-500/5' : 'border-transparent text-slate-500 hover:text-slate-400'
              }`}
            >
              AI Summarizer
            </button>
            {selectedEntity.type === 'CONTACT' && (
              <button
                onClick={() => { setTimelineTab('email'); setActionError(null); }}
                className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                  timelineTab === 'email' ? 'border-violet-500 text-violet-400 bg-violet-500/5' : 'border-transparent text-slate-500 hover:text-slate-400'
                }`}
              >
                AI Email
              </button>
            )}
          </div>

          {/* Timeline Action Entry Panels */}
          <div className="p-6 border-t border-slate-900 bg-[#07080e]/40">
            {timelineTab === 'notes' && (
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  required
                  placeholder="Log a client conversation or manual update..."
                  rows={3}
                  className="w-full p-3 bg-[#0f111c] border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-all"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-lg transition-all shadow cursor-pointer"
                >
                  Log Note
                </button>
              </form>
            )}

            {timelineTab === 'summarizer' && (
              <form onSubmit={handleSummarizeCall} className="space-y-2">
                <div className="text-[10px] text-slate-400 font-semibold mb-1">
                  Paste raw call transcript or text notes:
                </div>
                <textarea
                  value={summarizerTranscript}
                  onChange={(e) => setSummarizerTranscript(e.target.value)}
                  required
                  placeholder="Paste raw conversation logs here. Gemini will summarize action items and auto-generate tasks..."
                  rows={3}
                  className="w-full p-3 bg-[#0f111c] border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-all"
                />
                <button
                  type="submit"
                  disabled={summarizingCall}
                  className="w-full py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-lg transition-all shadow cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {summarizingCall ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Summarizing...
                    </>
                  ) : '✨ Summarize with Gemini'}
                </button>
              </form>
            )}

            {timelineTab === 'email' && (
              <div className="space-y-3">
                {!draftSubject ? (
                  <form onSubmit={handleDraftEmail} className="space-y-2">
                    <div className="text-[10px] text-slate-400 font-semibold mb-1">
                      What do you want to say to this contact?
                    </div>
                    <textarea
                      value={emailIntent}
                      onChange={(e) => setEmailIntent(e.target.value)}
                      required
                      placeholder="e.g. Schedule a sync on Thursday to detail our contract proposals..."
                      rows={3}
                      className="w-full p-3 bg-[#0f111c] border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={draftingEmail}
                      className="w-full py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-lg transition-all shadow cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {draftingEmail ? (
                        <>
                          <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Drafting...
                        </>
                      ) : '✨ Draft Email with Gemini'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSendEmail} className="space-y-3">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Review Drafted Email
                    </div>
                    <div>
                      <label className="block text-[8px] font-bold text-slate-500 uppercase mb-1">Subject</label>
                      <input
                        type="text"
                        value={draftSubject}
                        onChange={(e) => setDraftSubject(e.target.value)}
                        required
                        className="w-full p-2 bg-[#090a0f] border border-slate-850 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[8px] font-bold text-slate-500 uppercase mb-1">Email Body</label>
                      <textarea
                        value={draftBody}
                        onChange={(e) => setDraftBody(e.target.value)}
                        required
                        rows={6}
                        className="w-full p-2 bg-[#090a0f] border border-slate-850 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 font-sans leading-relaxed"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDraftSubject('')}
                        className="flex-1 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-400 text-xs font-semibold rounded-lg transition-colors cursor-pointer text-center"
                      >
                        Reset
                      </button>
                      <button
                        type="submit"
                        disabled={sendingEmail}
                        className="flex-[2] py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold rounded-lg transition-all shadow cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        {sendingEmail ? (
                          <>
                            <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Sending...
                          </>
                        ) : '📧 Send Email'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- CSV UTILITIES ---
const convertToCSV = (data: any[], headers: string[], keys: string[]) => {
  const csvRows = [];
  csvRows.push(headers.join(','));
  for (const row of data) {
    const values = keys.map((key) => {
      const val = row[key as keyof typeof row];
      const escaped = ('' + (val ?? '')).replace(/"/g, '""');
      return `"${escaped}"`;
    });
    csvRows.push(values.join(','));
  }
  return csvRows.join('\n');
};

const downloadCSV = (csvContent: string, fileName: string) => {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
