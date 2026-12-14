import { Router, Response } from 'express';
import { getSupabaseAnon, getSupabaseAdmin } from '../lib/supabaseAdmin';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

const router = Router();

function normalizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

/**
 * GET /api/auth/me
 * Returns the authenticated Supabase user and their profile row.
 */
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user!.id)
      .maybeSingle();

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }

    res.json({ user: req.user, profile });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to load user.' });
  }
});

/**
 * POST /api/auth/send-otp
 * Dispatches a real Supabase OTP via Email or SMS.
 */
router.post('/send-otp', async (req, res: Response) => {
  try {
    const { target, channel } = req.body as { target?: string; channel?: 'phone' | 'email' };
    if (!target || !channel) {
      res.status(400).json({ message: 'Both target and channel ("phone" | "email") are required.' });
      return;
    }

    const supabase = getSupabaseAnon();

    if (channel === 'phone') {
      const phone = normalizePhone(target);
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) {
        res.status(400).json({ message: error.message });
        return;
      }
      res.json({
        sessionId: `supa_phone_${phone}`,
        target: phone,
        channel: 'phone',
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return;
    }

    const email = target.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }

    res.json({
      sessionId: `supa_email_${email}`,
      target: email,
      channel: 'email',
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to send OTP via Supabase.' });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verifies a 6-digit OTP token with Supabase Auth and returns session tokens.
 */
router.post('/verify-otp', async (req, res: Response) => {
  try {
    const { target, channel, code, sessionId } = req.body as {
      target?: string;
      channel?: 'phone' | 'email';
      code?: string;
      sessionId?: string;
    };

    const cleanCode = (code || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      res.status(400).json({ message: 'A valid 6-digit OTP code is required.' });
      return;
    }

    let resolvedChannel = channel;
    let resolvedTarget = target?.trim() || '';

    if ((!resolvedChannel || !resolvedTarget) && sessionId) {
      if (sessionId.startsWith('supa_phone_')) {
        resolvedChannel = 'phone';
        resolvedTarget = sessionId.replace('supa_phone_', '');
      } else if (sessionId.startsWith('supa_email_')) {
        resolvedChannel = 'email';
        resolvedTarget = sessionId.replace('supa_email_', '');
      }
    }

    if (!resolvedTarget || !resolvedChannel) {
      res.status(400).json({ message: 'OTP target and channel are required.' });
      return;
    }

    const supabase = getSupabaseAnon();
    const verifyRes =
      resolvedChannel === 'phone'
        ? await supabase.auth.verifyOtp({
            phone: normalizePhone(resolvedTarget),
            token: cleanCode,
            type: 'sms',
          })
        : await supabase.auth.verifyOtp({
            email: resolvedTarget.toLowerCase(),
            token: cleanCode,
            type: 'email',
          });

    if (verifyRes.error || !verifyRes.data.session) {
      res.status(401).json({ message: verifyRes.error?.message || 'Invalid or expired OTP.' });
      return;
    }

    res.json({
      verified: true,
      target: resolvedTarget,
      channel: resolvedChannel,
      user: verifyRes.data.user,
      session: verifyRes.data.session,
    });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'OTP verification failed.' });
  }
});

export default router;
