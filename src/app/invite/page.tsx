import React from 'react';
import { db, invites, organizations } from '@/db';
import { eq } from 'drizzle-orm';
import Link from 'next/link';
import RedeemInviteForm from './RedeemInviteForm';

export default async function InvitePage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const searchParams = await props.searchParams;
  const token = searchParams.token;

  if (!token) {
    return <InviteErrorCard message="Invite token is missing. Please check your invitation link." />;
  }

  // Fetch invite details
  const inviteData = await db.query.invites.findFirst({
    where: eq(invites.token, token),
    with: {
      organization: true,
    },
  });

  if (!inviteData) {
    return <InviteErrorCard message="Invalid invite token. The invitation may have been deleted." />;
  }

  if (inviteData.status !== 'PENDING') {
    return (
      <InviteErrorCard
        message={`This invitation has already been ${inviteData.status.toLowerCase()}.`}
        extra={
          inviteData.status === 'ACCEPTED' ? (
            <Link href="/login" className="text-violet-400 hover:text-violet-300 font-semibold mt-4 inline-block">
              Go to Login Page
            </Link>
          ) : undefined
        }
      />
    );
  }

  if (new Date() > inviteData.expiresAt) {
    // Automatically update status to EXPIRED
    await db.update(invites).set({ status: 'EXPIRED' }).where(eq(invites.id, inviteData.id));
    return <InviteErrorCard message="This invitation has expired. Please ask your administrator to re-invite you." />;
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#090a0f] px-4 overflow-hidden py-12">
      {/* Background Gradients */}
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[60%] rounded-full bg-violet-600/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[60%] rounded-full bg-blue-600/10 blur-[150px] pointer-events-none" />

      <div className="w-full max-w-md glass-card rounded-2xl p-8 z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 bg-violet-600/10 rounded-xl mb-3 border border-violet-500/20">
            <svg className="w-8 h-8 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-violet-400 via-indigo-200 to-blue-400 bg-clip-text text-transparent">
            Join the Team
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            You've been invited to join <span className="font-semibold text-violet-300">{inviteData.organization.name}</span>
          </p>
        </div>

        <RedeemInviteForm token={token} email={inviteData.email} />
      </div>
    </div>
  );
}

function InviteErrorCard({ message, extra }: { message: string; extra?: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#090a0f] px-4">
      <div className="w-full max-w-md glass-card rounded-2xl p-8 text-center">
        <div className="inline-flex items-center justify-center p-3 bg-red-500/10 rounded-xl mb-4 border border-red-500/20">
          <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">Invitation Error</h2>
        <p className="text-slate-400 text-sm">{message}</p>
        {extra}
        <div className="mt-8 border-t border-slate-800/60 pt-6">
          <Link href="/login" className="text-sm text-slate-500 hover:text-slate-400 transition-colors">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
