import React from 'react';
import { getSession } from '@/lib/session';
import { db, users, invites } from '@/db';
import { eq, and } from 'drizzle-orm';
import InviteTeamForm from './InviteTeamForm';

export default async function TeamPage() {
  const session = (await getSession())!;

  // Fetch all users in organization
  const activeMembers = await db.query.users.findMany({
    where: eq(users.organizationId, session.organizationId),
    orderBy: [users.role],
  });

  // Fetch all pending invites in organization
  const pendingInvites = await db.query.invites.findMany({
    where: and(
      eq(invites.organizationId, session.organizationId),
      eq(invites.status, 'PENDING')
    ),
    orderBy: [invites.createdAt],
  });

  const isAdmin = session.role === 'ADMIN';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">Team Management</h1>
        <p className="text-slate-400 mt-2">
          Manage member permissions, roles, and issue new registration invitations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Side: Invite Form (Admins only) */}
        <div className="lg:col-span-1">
          <div className="glass-card rounded-2xl p-6 sticky top-8">
            <h2 className="text-xl font-bold text-white mb-6">Invite Member</h2>
            {isAdmin ? (
              <InviteTeamForm />
            ) : (
              <div className="text-slate-500 text-sm py-4">
                You must have an <span className="text-violet-400 font-semibold">ADMIN</span> role to generate invitations for new team members.
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Active Members & Invites */}
        <div className="lg:col-span-2 space-y-8">
          {/* Active Members Card */}
          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-xl font-bold text-white mb-6">Active Members</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/60">
                  {activeMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-800/10 transition-colors">
                      <td className="py-4 px-4 font-semibold text-white">
                        {member.name || <span className="text-slate-500">Unnamed User</span>}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs">{member.email}</td>
                      <td className="py-4 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          member.role === 'ADMIN' 
                            ? 'bg-violet-500/10 text-violet-400 border border-violet-500/20' 
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {member.role}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-500">
                        {new Date(member.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Invites Card */}
          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-xl font-bold text-white mb-6">Pending Invitations</h2>
            {pendingInvites.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">
                No pending invitations. Invite a member using the form on the left.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3 px-4">Invited Email</th>
                      <th className="py-3 px-4">Assigned Role</th>
                      <th className="py-3 px-4">Expiration</th>
                      {isAdmin && <th className="py-3 px-4">Verification Link</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/60">
                    {pendingInvites.map((invite) => (
                      <tr key={invite.id} className="hover:bg-slate-800/10 transition-colors">
                        <td className="py-4 px-4 font-semibold text-white">{invite.email}</td>
                        <td className="py-4 px-4">
                          <span className="bg-slate-800 text-slate-300 text-xs px-2.5 py-0.5 rounded-full">
                            {invite.role}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-500">
                          {new Date(invite.expiresAt) < new Date() ? (
                            <span className="text-red-500">Expired</span>
                          ) : (
                            <span>Expires {new Date(invite.expiresAt).toLocaleDateString()}</span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="py-4 px-4 font-mono text-xs text-violet-400">
                            <span className="bg-violet-950/20 px-2 py-1 rounded border border-violet-500/10">
                              /invite?token={invite.token.substring(0, 8)}...
                            </span>
                          </td>
                        )}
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
