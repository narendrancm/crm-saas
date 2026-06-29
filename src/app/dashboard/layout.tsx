import React from 'react';
import { getSession, clearSessionCookie } from '@/lib/session';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ThemeToggle from './ThemeToggle';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  // Server-side logout action handler
  async function handleLogout() {
    'use server';
    await clearSessionCookie();
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-[#F1F2F5] dark:bg-[#07080e] text-slate-800 dark:text-slate-100 flex flex-col md:flex-row transition-colors duration-200">
      {/* Dynamic Ambient Background Gradients */}
      <div className="fixed top-0 left-1/4 w-[60%] h-[40%] rounded-full bg-violet-900/5 blur-[120px] pointer-events-none z-0 dark:block hidden" />
      <div className="fixed bottom-0 right-1/4 w-[60%] h-[40%] rounded-full bg-blue-900/5 blur-[120px] pointer-events-none z-0 dark:block hidden" />

      {/* Sidebar Panel */}
      <aside className="w-full md:w-64 bg-[#0e0e10] border-r border-slate-900 flex flex-col z-10 shrink-0">
        {/* Header (Logo / Company name) */}
        <div className="p-6 border-b border-slate-900 flex items-center justify-between">
          <div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-violet-400 to-indigo-300 bg-clip-text text-transparent">
              AuraCRM
            </span>
            <div className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase mt-0.5">
              {session.orgName}
            </div>
          </div>
          <span className="text-[10px] bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded-full uppercase font-bold">
            {session.plan}
          </span>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 p-4 space-y-1.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
            </svg>
            Overview
          </Link>

          <Link
            href="/dashboard/companies"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            Companies
          </Link>

          <Link
            href="/dashboard/leads"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Leads & Contacts
          </Link>

          <Link
            href="/dashboard/deals"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            Deals Pipeline
          </Link>

          <Link
            href="/dashboard/tasks"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            Tasks Manager
          </Link>

          <Link
            href="/dashboard/team"
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-400 rounded-xl hover:bg-slate-800/40 hover:text-white transition-all"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Team & Invites
          </Link>
        </nav>

        {/* Footer (Profile & Logout) */}
        <div className="p-4 border-t border-slate-900 bg-slate-950/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-full bg-violet-600/20 border border-violet-500/20 flex items-center justify-center font-bold text-violet-400 text-sm">
              {session.name ? session.name[0].toUpperCase() : 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate text-white">{session.name || 'User'}</div>
              <div className="text-[10px] text-slate-400 truncate">{session.email}</div>
            </div>
          </div>
          <form action={handleLogout}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-red-950/20 hover:bg-red-950/40 border border-red-500/10 hover:border-red-500/25 text-red-400 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main page content area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Global Dashboard Topbar */}
        <header className="h-16 border-b border-slate-200/80 dark:border-slate-900/60 bg-white/70 dark:bg-[#07080e]/30 backdrop-blur-md flex items-center px-4 md:px-8 justify-between z-20 shrink-0 transition-colors">
          <form action="/dashboard/search" method="GET" className="w-full max-w-md flex items-center relative">
            <span className="absolute left-3.5 text-slate-400 text-xs">🔍</span>
            <input
              type="text"
              name="q"
              placeholder="Search AuraCRM with AI (e.g., 'leads > 5000')..."
              className="w-full bg-white dark:bg-[#0f111c]/90 border border-slate-200 dark:border-slate-800/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-violet-500 transition-all shadow-inner"
            />
          </form>
          <div className="flex items-center gap-3">
            <span className="text-[10px] bg-slate-100 dark:bg-[#0b0c16] border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-violet-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
              ✨ AI Co-pilot
            </span>
            <ThemeToggle />
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 min-w-0 overflow-y-auto relative z-10 px-4 md:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
