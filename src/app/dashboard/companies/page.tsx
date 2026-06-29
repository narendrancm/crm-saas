import React from 'react';
import { getCompanies } from '@/app/actions/crm';
import AddCompanyForm from './AddCompanyForm';

export default async function CompaniesPage() {
  const result = await getCompanies();
  const list = result.success ? (result.data || []) : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white">Companies</h1>
          <p className="text-slate-400 mt-2">
            Manage your accounts and target client companies.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: Add Company */}
        <div className="lg:col-span-1">
          <div className="glass-card rounded-2xl p-6 sticky top-8">
            <h2 className="text-xl font-bold text-white mb-6">Add Company</h2>
            <AddCompanyForm />
          </div>
        </div>

        {/* Right List: Company Directory */}
        <div className="lg:col-span-2">
          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-xl font-bold text-white mb-6">Company Directory</h2>

            {list.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                No companies registered yet. Create one on the left to start mapping contacts.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Domain</th>
                      <th className="py-3 px-4">Industry</th>
                      <th className="py-3 px-4">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/60">
                    {list.map((company) => (
                      <tr key={company.id} className="hover:bg-slate-800/10 transition-colors">
                        <td className="py-4 px-4 font-semibold text-white">{company.name}</td>
                        <td className="py-4 px-4 text-violet-400">
                          {company.domain ? (
                            <a
                              href={`https://${company.domain}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline"
                            >
                              {company.domain}
                            </a>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          {company.industry ? (
                            <span className="bg-slate-800 text-slate-300 text-xs px-2 py-1 rounded">
                              {company.industry}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-500">
                          {new Date(company.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
