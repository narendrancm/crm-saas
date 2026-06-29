import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

// Initialize Redis and Ratelimit if credentials exist
const redis = redisUrl && redisToken 
  ? new Redis({ url: redisUrl, token: redisToken })
  : null;

export const limiter = redis 
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, '60 s'), // 20 requests per minute
      analytics: true,
      prefix: 'auracrm_ratelimit',
    })
  : null;

export async function checkRateLimit(key: string): Promise<{ success: boolean; limit?: number; remaining?: number; reset?: number }> {
  if (limiter) {
    try {
      const result = await limiter.limit(key);
      return {
        success: result.success,
        limit: result.limit,
        remaining: result.remaining,
        reset: result.reset,
      };
    } catch (error) {
      console.error('Rate limiting error, bypassing limits:', error);
      return { success: true };
    }
  }

  // Bypass if Upstash is not configured
  return { success: true, limit: 100, remaining: 100, reset: Date.now() + 60000 };
}
