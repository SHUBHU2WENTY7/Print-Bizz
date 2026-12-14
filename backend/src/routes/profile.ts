import { Router, Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabaseAdmin';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

const router = Router();

/**
 * GET /api/profile
 */
router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user!.id)
      .maybeSingle();

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }
    res.json({ profile: data });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to fetch profile.' });
  }
});

/**
 * PUT /api/profile
 * Upserts full student profile, college details, terms acceptance, and ID card paths.
 */
router.put('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const body = req.body || {};

    const payload = {
      id: req.user!.id,
      name: body.name ?? '',
      email: body.email ?? req.user!.email ?? '',
      phone: body.phone ?? req.user!.phone ?? '',
      state: body.state ?? '',
      city: body.city ?? '',
      pincode: body.pincode ?? '',
      college: body.college ?? '',
      college_address: body.collegeAddress ?? body.college_address ?? '',
      university: body.university ?? '',
      roll_number: body.rollNumber ?? body.roll_number ?? '',
      seat_number: body.seatNumber ?? body.seat_number ?? '',
      year: body.year ?? '',
      semester: body.semester ?? '',
      auth_provider: body.authProvider ?? body.auth_provider ?? 'otp',
      google_email: body.googleEmail ?? body.google_email ?? '',
      google_avatar: body.googleAvatar ?? body.google_avatar ?? null,
      terms_accepted: Boolean(body.termsAccepted ?? body.terms_accepted),
      terms_accepted_at: body.termsAcceptedAt ?? body.terms_accepted_at ?? null,
      id_card_front: body.idCardFront ?? body.id_card_front ?? null,
      id_card_back: body.idCardBack ?? body.id_card_back ?? null,
      is_registered: Boolean(body.isRegistered ?? body.is_registered ?? true),
    };

    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }

    res.json({ profile: data });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to update profile.' });
  }
});

export default router;
