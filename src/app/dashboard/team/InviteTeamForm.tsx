'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createTeamInvite } from '@/app/actions/auth';

export default function InviteTeamForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInviteUrl(null);
    setCopied(false);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const result = await createTeamInvite(formData);

    if (result.success && result.data?.inviteLink) {
      formRef.current?.reset();
      // Build full URL locally
      const fullUrl = `${window.location.origin}${result.data.inviteLink}`;
      setInviteUrl(fullUrl);
      router.refresh();
    } else {
      setError(result.error || 'Failed to generate invitation');
    }
    setLoading(false);
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  return (
    <div className="space-y-6">
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs">
            {error}
          </div>
        )}

        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
            Teammate Email
          </label>
          <input
            type="email"
            name="email"
            required
            placeholder="colleague@company.com"
            className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
            Access Role
          </label>
          <select
            name="role"
            className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500 transition-colors"
          >
            <option value="MEMBER">MEMBER (Read/Write CRM)</option>
            <option value="ADMIN">ADMIN (Full Control & Billing)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-xl transition-all shadow-md active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          ) : (
            'Generate Invite'
          )}
        </button>
      </form>

      {inviteUrl && (
        <div className="p-4 rounded-xl bg-violet-950/15 border border-violet-900/25 space-y-2 animate-fadeIn">
          <div className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">
            Share Registration Link
          </div>
          <div className="flex gap-2 items-center">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 bg-[#090a0f] border border-slate-900 rounded-lg p-2 font-mono text-[10px] text-slate-300 truncate focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                copied 
                  ? 'bg-emerald-500/25 border border-emerald-500/25 text-emerald-400' 
                  : 'bg-violet-600 hover:bg-violet-500 text-white'
              }`}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-[10px] text-slate-500">
            This token link is valid for 48 hours and links the register account to this organization.
          </p>
        </div>
      )}
    </div>
  );
}
