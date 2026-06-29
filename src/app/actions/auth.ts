'use server';

import { db, organizations, users, invites } from '@/db';
import { eq, and } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { setSessionCookie, clearSessionCookie, getSession } from '@/lib/session';
import { createStripeCustomer } from '@/lib/stripe';
import { headers } from 'next/headers';
import { checkRateLimit } from '@/lib/ratelimit';

export type ActionResponse<T = any> = {
  success: boolean;
  error?: string;
  data?: T;
};

// 1. SIGN UP (NEW ORGANIZATION & ADMIN USER)
export async function signUpUser(formData: FormData): Promise<ActionResponse> {
  const headersList = await headers();
  const ip = headersList.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
  const rateCheck = await checkRateLimit(`auth_${ip}`);
  if (!rateCheck.success) {
    throw new Error('Too many attempts, please try again later');
  }

  const name = formData.get('name') as string;
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const companyName = formData.get('companyName') as string;

  if (!name || !email || !password || !companyName) {
    return { success: false, error: 'All fields are required' };
  }

  try {
    // Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (existingUser) {
      return { success: false, error: 'User with this email already exists' };
    }

    // 1. Create Organization
    const [newOrg] = await db.insert(organizations).values({
      name: companyName,
      plan: 'free',
    }).returning();

    // 2. Create Stripe Customer (in background or sync)
    const stripeCustomerId = await createStripeCustomer(email.toLowerCase(), companyName, newOrg.id);

    // Update org with stripeCustomerId
    await db.update(organizations)
      .set({ stripeCustomerId })
      .where(eq(organizations.id, newOrg.id));

    // 3. Hash Password
    const passwordHash = await bcrypt.hash(password, 10);

    // 4. Create User (ADMIN)
    const [newUser] = await db.insert(users).values({
      organizationId: newOrg.id,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'ADMIN',
    }).returning();

    // 5. Establish Session
    await setSessionCookie({
      userId: newUser.id,
      email: newUser.email,
      name: newUser.name,
      organizationId: newOrg.id,
      orgName: newOrg.name,
      plan: 'free',
      role: 'ADMIN',
    });

    return { success: true };
  } catch (error: any) {
    console.error('Sign up error:', error);
    return { success: false, error: error.message || 'An error occurred during sign up' };
  }
}

// 2. LOG IN
export async function loginUser(formData: FormData): Promise<ActionResponse> {
  const headersList = await headers();
  const ip = headersList.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
  const rateCheck = await checkRateLimit(`auth_${ip}`);
  if (!rateCheck.success) {
    throw new Error('Too many attempts, please try again later');
  }

  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { success: false, error: 'Email and password are required' };
  }

  try {
    // Find User
    const user = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (!user) {
      return { success: false, error: 'Invalid email or password' };
    }

    // Validate Password
    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return { success: false, error: 'Invalid email or password' };
    }

    // Fetch Organization
    const org = await db.query.organizations.findFirst({
      where: eq(organizations.id, user.organizationId),
    });

    if (!org) {
      return { success: false, error: 'Organization not found' };
    }

    // Set Session
    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      organizationId: org.id,
      orgName: org.name,
      plan: org.plan,
      role: user.role,
    });

    return { success: true };
  } catch (error: any) {
    console.error('Login error:', error);
    return { success: false, error: error.message || 'An error occurred during login' };
  }
}

// 3. LOG OUT
export async function logoutUser() {
  await clearSessionCookie();
}

// 4. GENERATE TEAM INVITE
export async function createTeamInvite(formData: FormData): Promise<ActionResponse<{ inviteLink: string }>> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  if (session.role !== 'ADMIN') {
    return { success: false, error: 'Only admins can invite team members' };
  }

  const email = formData.get('email') as string;
  const role = (formData.get('role') as string) || 'MEMBER';

  if (!email) {
    return { success: false, error: 'Email is required' };
  }

  try {
    // Check if user is already in the system
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (existingUser) {
      return { success: false, error: 'A user with this email is already registered' };
    }

    // Check for existing pending invite
    const existingInvite = await db.query.invites.findFirst({
      where: and(
        eq(invites.email, email.toLowerCase()),
        eq(invites.status, 'PENDING'),
        eq(invites.organizationId, session.organizationId)
      ),
    });

    // Generate unique token
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    if (existingInvite) {
      // Re-issue / Update invite
      await db.update(invites)
        .set({ token, expiresAt, role, createdAt: new Date() })
        .where(eq(invites.id, existingInvite.id));
    } else {
      // Create new invite
      await db.insert(invites).values({
        organizationId: session.organizationId,
        email: email.toLowerCase(),
        role,
        token,
        status: 'PENDING',
        invitedById: session.userId,
        expiresAt,
      });
    }

    const inviteLink = `/invite?token=${token}`;
    return { success: true, data: { inviteLink } };
  } catch (error: any) {
    console.error('Invite generation error:', error);
    return { success: false, error: error.message || 'Failed to create team invite' };
  }
}

// 5. REDEEM INVITE (JOIN TEAM)
export async function redeemInvite(formData: FormData): Promise<ActionResponse> {
  const token = formData.get('token') as string;
  const name = formData.get('name') as string;
  const password = formData.get('password') as string;

  if (!token || !name || !password) {
    return { success: false, error: 'All fields are required' };
  }

  try {
    // 1. Fetch Invite
    const invite = await db.query.invites.findFirst({
      where: eq(invites.token, token),
    });

    if (!invite) {
      return { success: false, error: 'Invalid invite token' };
    }

    if (invite.status !== 'PENDING') {
      return { success: false, error: `This invite has already been ${invite.status.toLowerCase()}` };
    }

    if (new Date() > invite.expiresAt) {
      await db.update(invites).set({ status: 'EXPIRED' }).where(eq(invites.id, invite.id));
      return { success: false, error: 'This invite has expired' };
    }

    // 2. Check if user already exists (just in case they registered independently in the meantime)
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, invite.email),
    });

    if (existingUser) {
      await db.update(invites).set({ status: 'ACCEPTED' }).where(eq(invites.id, invite.id));
      return { success: false, error: 'User is already registered' };
    }

    // 3. Fetch Organization details
    const org = await db.query.organizations.findFirst({
      where: eq(organizations.id, invite.organizationId),
    });

    if (!org) {
      return { success: false, error: 'The organization you are trying to join does not exist' };
    }

    // 4. Hash password and save new User
    const passwordHash = await bcrypt.hash(password, 10);
    const [newUser] = await db.insert(users).values({
      organizationId: invite.organizationId,
      name,
      email: invite.email,
      passwordHash,
      role: invite.role,
    }).returning();

    // 5. Mark Invite as Accepted
    await db.update(invites)
      .set({ status: 'ACCEPTED' })
      .where(eq(invites.id, invite.id));

    // 6. Establish Session
    await setSessionCookie({
      userId: newUser.id,
      email: newUser.email,
      name: newUser.name,
      organizationId: org.id,
      orgName: org.name,
      plan: org.plan,
      role: newUser.role,
    });

    return { success: true };
  } catch (error: any) {
    console.error('Invite redemption error:', error);
    return { success: false, error: error.message || 'Failed to redeem invite' };
  }
}
