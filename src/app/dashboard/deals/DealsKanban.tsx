'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  createDeal, 
  updateDealStage, 
  deleteDeal, 
  getTimeline, 
  createNote 
} from '@/app/actions/crm';
import { summarizeMeetingTranscript } from '@/app/actions/ai';

const STAGES = [
  { id: 'PROPOSAL', name: 'Proposal / Quote' },
  { id: 'NEGOTIATION', name: 'Negotiation' },
  { id: 'WON', name: 'Won (Closed)' },
  { id: 'LOST', name: 'Lost (Closed)' },
];

interface DealsKanbanProps {
  initialDeals: any[];
  contacts: any[];
  leads: any[];
}

export default function DealsKanban({ initialDeals, contacts, leads }: DealsKanbanProps) {
  const router = useRouter();
  const [showAddDeal, setShowAddDeal] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<{ id: string; name: string } | null>(null);
  
  // Drag over tracking
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Timeline State
  const [timelineNotes, setTimelineNotes] = useState<any[]>([]);
  const [noteContent, setNoteContent] = useState('');
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  // AI Summarizer states
  const [timelineTab, setTimelineTab] = useState<'notes' | 'summarizer'>('notes');
  const [summarizerTranscript, setSummarizerTranscript] = useState('');
  const [summarizingCall, setSummarizingCall] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // --- ACTIONS ---

  const handleCreateDeal = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createDeal(formData);
    if (result.success) {
      setShowAddDeal(false);
      router.refresh();
    } else {
      setError(result.error || 'Failed to create deal');
    }
  };

  const handleDeleteDeal = async (dealId: string) => {
    if (confirm('Are you sure you want to delete this deal?')) {
      const result = await deleteDeal(dealId);
      if (result.success) {
        if (selectedDeal && selectedDeal.id === dealId) {
          setSelectedDeal(null);
        }
        router.refresh();
      }
    }
  };

  // --- DRAG & DROP HANDLERS ---

  const handleDragStart = (e: React.DragEvent, dealId: string) => {
    e.dataTransfer.setData('text/plain', dealId);
  };

  const handleDragOver = (e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    setDragOverColumn(columnId);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, targetStage: string) => {
    e.preventDefault();
    setDragOverColumn(null);
    
    const dealId = e.dataTransfer.getData('text/plain');
    if (!dealId) return;

    // Call server action to update stage
    const result = await updateDealStage(dealId, targetStage);
    if (result.success) {
      router.refresh();
      // Update timeline if open
      if (selectedDeal && selectedDeal.id === dealId) {
        loadTimeline(dealId);
      }
    }
  };

  // --- TIMELINE FEED ---

  const loadTimeline = async (id: string) => {
    setLoadingTimeline(true);
    const result = await getTimeline('DEAL', id);
    if (result.success) {
      setTimelineNotes(result.data || []);
    }
    setLoadingTimeline(false);
  };

  const openTimeline = (id: string, name: string) => {
    setSelectedDeal({ id, name });
    loadTimeline(id);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeal || !noteContent.trim()) return;

    const result = await createNote('DEAL', selectedDeal.id, noteContent);
    if (result.success) {
      setNoteContent('');
      loadTimeline(selectedDeal.id);
    }
  };

  const handleSummarizeCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeal || !summarizerTranscript.trim()) return;

    setSummarizingCall(true);
    const result = await summarizeMeetingTranscript('DEAL', selectedDeal.id, summarizerTranscript);
    if (result.success) {
      setSummarizerTranscript('');
      loadTimeline(selectedDeal.id);
      router.refresh();
    } else {
      alert(result.error || 'Failed to summarize call');
    }
    setSummarizingCall(false);
  };

  // --- HELPERS ---

  const getStageTotal = (stageId: string) => {
    const sum = initialDeals
      .filter((d) => d.stage === stageId)
      .reduce((acc, d) => acc + parseFloat(d.value), 0);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(sum);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-white">Kanban Workspace</h2>
        <button
          onClick={() => setShowAddDeal(true)}
          className="py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer"
        >
          + Create Deal
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-start h-[70vh] overflow-y-auto pr-1">
        {STAGES.map((stage) => {
          const stageDeals = initialDeals.filter((d) => d.stage === stage.id);
          const isOver = dragOverColumn === stage.id;

          return (
            <div
              key={stage.id}
              onDragOver={(e) => handleDragOver(e, stage.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, stage.id)}
              className={`flex flex-col bg-[#0b0c16]/55 border rounded-2xl p-4 min-h-[50vh] transition-all ${
                isOver 
                  ? 'border-violet-500/50 bg-violet-950/5 shadow-md shadow-violet-500/5' 
                  : 'border-slate-900/60'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-900/80">
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">{stage.name}</h3>
                  <div className="text-[10px] text-slate-500 mt-0.5">{stageDeals.length} Deals</div>
                </div>
                <span className="text-xs font-mono font-semibold text-violet-400">
                  {getStageTotal(stage.id)}
                </span>
              </div>

              {/* Deal Cards Container */}
              <div className="flex-1 space-y-3 overflow-y-auto pr-0.5">
                {stageDeals.length === 0 ? (
                  <div className="py-8 text-center text-slate-600 text-xs border border-dashed border-slate-900/60 rounded-xl">
                    Drag deals here
                  </div>
                ) : (
                  stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, deal.id)}
                      className="glass-card rounded-xl p-4 border border-slate-900/80 hover:border-slate-800 cursor-grab active:cursor-grabbing group relative animate-fadeIn"
                    >
                      <h4 className="font-bold text-white text-sm truncate pr-6 mb-1">
                        <button
                          onClick={() => openTimeline(deal.id, deal.title)}
                          className="hover:underline hover:text-violet-300 text-left"
                        >
                          {deal.title}
                        </button>
                      </h4>
                      
                      <div className="text-xs font-mono text-slate-400 font-semibold mb-2">
                        ${parseFloat(deal.value).toLocaleString()}
                      </div>

                      {/* Contact Info */}
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1.5">
                        <svg className="w-3.5 h-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span className="truncate">
                          {deal.contact.firstName} {deal.contact.lastName}
                        </span>
                      </div>

                      {/* Company Info */}
                      {deal.contact.company && (
                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                          <svg className="w-3.5 h-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                          </svg>
                          <span className="truncate">{deal.contact.company.name}</span>
                        </div>
                      )}

                      {/* Expected Close Date */}
                      {deal.expectedCloseDate && (
                        <div className="text-[9px] text-slate-500 mt-3 pt-2 border-t border-slate-900/60 flex justify-between items-center">
                          <span>Target:</span>
                          <span className="font-semibold text-slate-400">
                            {new Date(deal.expectedCloseDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}

                      {/* Card Actions */}
                      <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleDeleteDeal(deal.id)}
                          className="p-1 hover:text-red-400 cursor-pointer"
                          title="Delete Deal"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* --- CREATE DEAL MODAL DIALOG --- */}
      {showAddDeal && (
        <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass rounded-2xl border border-slate-800 p-6 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-4">
              <h3 className="text-lg font-bold text-white">Create New Deal</h3>
              <button onClick={() => setShowAddDeal(false)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCreateDeal} className="space-y-4 overflow-y-auto flex-1 pr-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Deal Title
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Enterprise License Contract"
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
                    placeholder="e.g. 15000"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Expected Close Date
                  </label>
                  <input
                    type="date"
                    name="expectedCloseDate"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Sales Stage
                  </label>
                  <select
                    name="stage"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="PROPOSAL">Proposal / Quote</option>
                    <option value="NEGOTIATION">Negotiation</option>
                    <option value="WON">Won (Closed)</option>
                    <option value="LOST">Lost (Closed)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Source Lead (Optional)
                  </label>
                  <select
                    name="leadId"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="">No linked lead</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Primary Customer Contact
                </label>
                <select
                  name="contactId"
                  required
                  className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                >
                  <option value="">Select a contact...</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} {c.company ? `(${c.company.name})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => setShowAddDeal(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-slate-900 text-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Save Deal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- TIMELINE / ACTIVITY SLIDE-OUT PANEL --- */}
      {selectedDeal && (
        <div className="fixed inset-y-0 right-0 w-full md:w-96 bg-[#0a0c16] border-l border-slate-900 shadow-2xl z-40 flex flex-col glass animate-slideLeft">
          {/* Header */}
          <div className="p-6 border-b border-slate-900 flex justify-between items-center">
            <div>
              <span className="text-[10px] text-violet-400 uppercase tracking-wider font-bold">
                DEAL Activity Timeline
              </span>
              <h3 className="text-lg font-bold text-white mt-1 truncate max-w-[220px]">
                {selectedDeal.name}
              </h3>
            </div>
            <button
              onClick={() => setSelectedDeal(null)}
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
                No logs or notes recorded for this deal. Type a note below!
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
              onClick={() => { setTimelineTab('notes'); setError(null); }}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                timelineTab === 'notes' ? 'border-violet-500 text-violet-400 bg-violet-500/5' : 'border-transparent text-slate-500 hover:text-slate-400'
              }`}
            >
              Notes
            </button>
            <button
              onClick={() => { setTimelineTab('summarizer'); setError(null); }}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                timelineTab === 'summarizer' ? 'border-violet-500 text-violet-400 bg-violet-500/5' : 'border-transparent text-slate-500 hover:text-slate-400'
              }`}
            >
              AI Summarizer
            </button>
          </div>

          {/* Timeline Note Entry */}
          <div className="p-6 border-t border-slate-900 bg-[#07080e]/40">
            {timelineTab === 'notes' && (
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  required
                  placeholder="Log notes about deal discussions..."
                  rows={3}
                  className="w-full p-3 bg-[#0f111c] border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-violet-500"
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
                  placeholder="Paste conversation details here. Gemini will summarize action items and auto-create todo tasks..."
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
          </div>
        </div>
      )}
    </div>
  );
}
