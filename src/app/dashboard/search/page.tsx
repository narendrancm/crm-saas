import React from 'react';
import { executeNaturalLanguageSearch } from '@/app/actions/ai';
import Link from 'next/link';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = params.q || '';

  if (!query.trim()) {
    return (
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-white">AI Search Explorer</h2>
        <div className="glass-card rounded-2xl p-8 text-center text-slate-500">
          Enter a search query in the search bar above (e.g. "show leads worth more than 5000" or "list contacts at Google").
        </div>
      </div>
    );
  }

  const result = await executeNaturalLanguageSearch(query);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold text-white">AI Search Results</h2>
        <p className="text-xs text-slate-400">
          Translating query: <span className="font-mono text-violet-400 font-semibold">"{query}"</span>
        </p>
      </div>

      {!result.success ? (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {result.error || 'Failed to complete search.'}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-violet-500/15 border border-violet-500/30 text-violet-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
              Entity Match: {result.data?.table}
            </span>
            <span className="text-[10px] text-slate-500">
              Found {result.data?.results.length || 0} matches
            </span>
          </div>

          <div className="glass-card rounded-2xl p-6 overflow-hidden">
            {result.data?.results.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                No matching rows found in the database.
              </div>
            ) : (
              <div className="overflow-x-auto">
                {result.data?.table === 'leads' && (
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                      <tr>
                        <th className="py-3 px-4">Opportunity</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Deal Value</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">AI Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {result.data.results.map((lead: any) => (
                        <tr key={lead.id} className="hover:bg-slate-800/10 transition-colors">
                          <td className="py-4 px-4 font-semibold text-white">
                            <Link href="/dashboard/leads" className="hover:underline text-violet-400">
                              {lead.title}
                            </Link>
                          </td>
                          <td className="py-4 px-4 text-slate-400">
                            {lead.contact ? `${lead.contact.firstName} ${lead.contact.lastName || ''}` : '—'}
                          </td>
                          <td className="py-4 px-4 font-mono font-medium">${parseFloat(lead.value).toLocaleString()}</td>
                          <td className="py-4 px-4 text-xs font-semibold text-slate-400">{lead.status}</td>
                          <td className="py-4 px-4 text-xs font-medium text-violet-400">{lead.confidence}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {result.data?.table === 'contacts' && (
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                      <tr>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Company</th>
                        <th className="py-3 px-4">Job Title</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Phone</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {result.data.results.map((c: any) => (
                        <tr key={c.id} className="hover:bg-slate-800/10 transition-colors">
                          <td className="py-4 px-4 font-semibold text-white">
                            <Link href="/dashboard/leads" className="hover:underline text-violet-400">
                              {c.firstName} {c.lastName}
                            </Link>
                          </td>
                          <td className="py-4 px-4 text-slate-300">{c.company ? c.company.name : '—'}</td>
                          <td className="py-4 px-4 text-slate-400 text-xs">{c.jobTitle || '—'}</td>
                          <td className="py-4 px-4 font-mono text-xs text-slate-400">{c.email || '—'}</td>
                          <td className="py-4 px-4 text-xs">{c.phone || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {result.data?.table === 'deals' && (
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                      <tr>
                        <th className="py-3 px-4">Deal Title</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Stage</th>
                        <th className="py-3 px-4">Deal Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {result.data.results.map((d: any) => (
                        <tr key={d.id} className="hover:bg-slate-800/10 transition-colors">
                          <td className="py-4 px-4 font-semibold text-white">
                            <Link href="/dashboard/deals" className="hover:underline text-violet-400">
                              {d.title}
                            </Link>
                          </td>
                          <td className="py-4 px-4 text-slate-400">
                            {d.contact ? `${d.contact.firstName} ${d.contact.lastName || ''}` : '—'}
                          </td>
                          <td className="py-4 px-4 text-xs font-semibold text-slate-400">{d.stage}</td>
                          <td className="py-4 px-4 font-mono font-medium">${parseFloat(d.value).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {result.data?.table === 'companies' && (
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                      <tr>
                        <th className="py-3 px-4">Company Name</th>
                        <th className="py-3 px-4">Domain</th>
                        <th className="py-3 px-4">Industry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {result.data.results.map((co: any) => (
                        <tr key={co.id} className="hover:bg-slate-800/10 transition-colors">
                          <td className="py-4 px-4 font-semibold text-white">
                            <Link href="/dashboard/companies" className="hover:underline text-violet-400">
                              {co.name}
                            </Link>
                          </td>
                          <td className="py-4 px-4 font-mono text-xs text-slate-400">{co.domain || '—'}</td>
                          <td className="py-4 px-4 text-slate-400 text-xs">{co.industry || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {result.data?.table === 'tasks' && (
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                      <tr>
                        <th className="py-3 px-4">Task Title</th>
                        <th className="py-3 px-4">Priority</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {result.data.results.map((t: any) => (
                        <tr key={t.id} className="hover:bg-slate-800/10 transition-colors">
                          <td className="py-4 px-4 font-semibold text-white">
                            <Link href="/dashboard/tasks" className="hover:underline text-violet-400">
                              {t.title}
                            </Link>
                          </td>
                          <td className="py-4 px-4 text-xs font-semibold text-slate-400">{t.priority}</td>
                          <td className="py-4 px-4 text-xs font-semibold text-slate-400">{t.status}</td>
                          <td className="py-4 px-4 text-xs text-slate-400">
                            {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
