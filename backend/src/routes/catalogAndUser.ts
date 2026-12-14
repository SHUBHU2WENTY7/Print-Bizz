import { Router, Request, Response } from 'express';
import { getSupabaseAdmin, isSupabaseConfigured } from '../lib/supabaseAdmin';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

// ============================================================================
// PRODUCTS (Public read)
// ============================================================================
router.get('/products', async (_req: Request, res: Response) => {
  try {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ message: 'Supabase is not configured.' });
      return;
    }
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('products').select('*').eq('in_stock', true);
    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }
    res.json({ products: data || [] });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to fetch products.' });
  }
});

// ============================================================================
// ADDRESSES
// ============================================================================
router.get('/addresses', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ addresses: data || [] });
});

router.post('/addresses', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const b = req.body || {};
  if (b.isDefault) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', req.user!.id);
  }
  const { data, error } = await supabase
    .from('addresses')
    .insert({
      user_id: req.user!.id,
      label: b.label || 'College Campus',
      recipient_name: b.recipientName || '',
      phone: b.phone || '',
      line1: b.line1 || '',
      area: b.area || '',
      city: b.city || '',
      pincode: b.pincode || '',
      landmark: b.landmark || '',
      instructions: b.instructions || '',
      is_default: Boolean(b.isDefault),
    })
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.status(201).json({ address: data });
});

router.patch('/addresses/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const b = req.body || {};
  if (b.isDefault) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', req.user!.id);
  }
  const { data, error } = await supabase
    .from('addresses')
    .update({
      ...(b.label !== undefined ? { label: b.label } : {}),
      ...(b.recipientName !== undefined ? { recipient_name: b.recipientName } : {}),
      ...(b.phone !== undefined ? { phone: b.phone } : {}),
      ...(b.line1 !== undefined ? { line1: b.line1 } : {}),
      ...(b.area !== undefined ? { area: b.area } : {}),
      ...(b.city !== undefined ? { city: b.city } : {}),
      ...(b.pincode !== undefined ? { pincode: b.pincode } : {}),
      ...(b.landmark !== undefined ? { landmark: b.landmark } : {}),
      ...(b.instructions !== undefined ? { instructions: b.instructions } : {}),
      ...(b.isDefault !== undefined ? { is_default: Boolean(b.isDefault) } : {}),
    })
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id)
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ address: data });
});

router.delete('/addresses/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id);

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ deleted: true });
});

// ============================================================================
// DOCUMENTS
// ============================================================================
router.get('/documents', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('uploaded_at', { ascending: false });

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ documents: data || [] });
});

router.post('/documents', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const b = req.body || {};
  const { data, error } = await supabase
    .from('documents')
    .insert({
      user_id: req.user!.id,
      name: b.name || 'document.pdf',
      size_bytes: Number(b.size || 0),
      file_type: b.fileType || 'pdf',
      storage_path: b.storagePath || null,
      data_url: b.dataUrl || null,
      page_count: Number(b.pageCount || 1),
      color_page_count: Number(b.colorPageCount || 0),
      bw_page_count: Number(b.bwPageCount || 1),
      status: b.status || 'ready',
      validation_message: b.validationMessage || null,
      preview_pages: b.previewPages || [],
      extracted_text: b.extractedText || [],
      extracted_metadata: b.extractedMetadata || {},
      is_real_file: b.isRealFile ?? true,
    })
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.status(201).json({ document: data });
});

router.delete('/documents/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('documents')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id);

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ deleted: true });
});

// ============================================================================
// CART
// ============================================================================
router.get('/cart', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('cart_items')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false });

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ items: data || [] });
});

router.post('/cart', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const b = req.body || {};
  const { data, error } = await supabase
    .from('cart_items')
    .insert({
      user_id: req.user!.id,
      product_id: b.product?.id || 'deluxe-black-book',
      document_id: b.document?.id && /^[0-9a-f-]{36}$/i.test(b.document.id) ? b.document.id : null,
      product_snapshot: b.product || {},
      customization: b.customization || {},
      pricing: b.pricing || {},
      document_snapshot: b.document || {},
      copies: Number(b.customization?.copies || 1),
    })
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.status(201).json({ item: data });
});

router.patch('/cart/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const b = req.body || {};
  const { data, error } = await supabase
    .from('cart_items')
    .update({
      ...(b.customization ? { customization: b.customization } : {}),
      ...(b.pricing ? { pricing: b.pricing } : {}),
      ...(b.copies !== undefined ? { copies: Number(b.copies) } : {}),
    })
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id)
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ item: data });
});

router.delete('/cart/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id);

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ deleted: true });
});

router.delete('/cart', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('cart_items').delete().eq('user_id', req.user!.id);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ cleared: true });
});

// ============================================================================
// WISHLIST, NOTIFICATIONS, SUPPORT TICKETS
// ============================================================================
router.get('/wishlist', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('wishlists')
    .select('product_id')
    .eq('user_id', req.user!.id);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ wishlist: (data || []).map((w: any) => w.product_id) });
});

router.post('/wishlist/:productId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('wishlists')
    .upsert({ user_id: req.user!.id, product_id: req.params.productId }, { onConflict: 'user_id,product_id' });
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.status(201).json({ added: true });
});

router.delete('/wishlist/:productId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('wishlists')
    .delete()
    .eq('user_id', req.user!.id)
    .eq('product_id', req.params.productId);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ removed: true });
});

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false });
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ notifications: data || [] });
});

router.patch('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', req.user!.id);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ updated: true });
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ updated: true });
});

router.delete('/notifications/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id);
  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.json({ deleted: true });
});

router.post('/support/tickets', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const supabase = getSupabaseAdmin();
  const { subject, message, customerEmail } = req.body as {
    subject?: string;
    message?: string;
    customerEmail?: string;
  };
  if (!subject?.trim() || !message?.trim()) {
    res.status(400).json({ message: 'Subject and message are required.' });
    return;
  }
  const ticketNumber = `TKT-PB-${Math.floor(10000 + Math.random() * 90000)}`;
  const { data, error } = await supabase
    .from('support_tickets')
    .insert({
      ticket_number: ticketNumber,
      user_id: req.user?.id || null,
      customer_email: customerEmail || req.user?.email || '',
      subject: subject.trim(),
      message: message.trim(),
    })
    .select('*')
    .single();

  if (error) {
    res.status(400).json({ message: error.message });
    return;
  }
  res.status(201).json({ ticket: data });
});

export default router;
