import { Request, Response, NextFunction } from 'express';
import { User } from '@supabase/supabase-js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../lib/supabaseAdmin';

export interface AuthenticatedRequest extends Request {
  user?: User;
  accessToken?: string;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

/**
 * Requires a valid Supabase JWT access token in the Authorization header.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ message: 'Supabase backend credentials are not configured.' });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ message: 'Missing Authorization Bearer token.' });
      return;
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({ message: error?.message || 'Invalid or expired Supabase session token.' });
      return;
    }

    req.user = data.user;
    req.accessToken = token;
    next();
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Authentication check failed.' });
  }
}

/**
 * Attaches req.user if a valid Bearer token is present, but allows unauthenticated callers.
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token && isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        req.user = data.user;
        req.accessToken = token;
      }
    }
  } catch {
    // Ignore optional auth failures
  }
  next();
}
