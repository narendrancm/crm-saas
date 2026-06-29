import Stripe from 'stripe';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

export const stripe = stripeSecretKey 
  ? new Stripe(stripeSecretKey, {
      apiVersion: '2025-01-27' as any,
    }) 
  : null;

export async function createStripeCustomer(email: string, orgName: string, orgId: string) {
  if (stripe) {
    try {
      const customer = await stripe.customers.create({
        email,
        name: orgName,
        metadata: { organizationId: orgId },
      });
      return customer.id;
    } catch (error) {
      console.error('Failed to create Stripe customer:', error);
      return `cus_err_${Date.now()}`;
    }
  }
  
  // Local development fallback
  return `cus_mock_${Math.random().toString(36).substring(7)}`;
}
