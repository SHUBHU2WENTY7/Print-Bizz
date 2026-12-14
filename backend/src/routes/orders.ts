import { Router, Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabaseAdmin';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

const router = Router();

/**
 * GET /api/orders
 */
router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }
    res.json({ orders: data || [] });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to fetch orders.' });
  }
});

/**
 * GET /api/orders/:id
 */
router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('user_id', req.user!.id)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }
    if (!data) {
      res.status(404).json({ message: 'Order not found.' });
      return;
    }
    res.json({ order: data });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to fetch order.' });
  }
});

/**
 * POST /api/orders
 * Persists a verified order + order_items + notification and clears user's cart.
 */
router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const body = req.body || {};

    if (!body.razorpayPaymentId && !body.transactionId) {
      res.status(400).json({ message: 'Verified Razorpay payment ID is required to create an order.' });
      return;
    }

    const orderNumber = body.orderNumber || `PB-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const pricing = body.pricing || {};
    const items = Array.isArray(body.items) ? body.items : [];

    const orderRow = {
      order_number: orderNumber,
      user_id: req.user!.id,
      customer_name: body.customerName || 'Student',
      customer_phone: body.customerPhone || '',
      customer_email: body.customerEmail || req.user!.email || '',
      address_snapshot: body.address || {},
      items_snapshot: items,
      pricing,
      subtotal: Number(pricing.subtotal || 0),
      delivery_fee: Number(pricing.deliveryFee || 0),
      home_delivery_charge: Number(pricing.homeDeliveryCharge || 0),
      gst_tax: Number(pricing.gstTax || 0),
      discount: Number(pricing.discount || 0),
      total_amount: Number(pricing.total || 0),
      delivery_type: body.deliveryType || 'campus',
      delivery_speed: body.deliverySpeed || 'standard',
      delivery_instructions: body.deliveryInstructions || body.address?.instructions || '',
      payment_method: body.paymentMethod || 'Razorpay',
      payment_status: body.paymentStatus || 'PAID',
      transaction_id: body.transactionId || body.razorpayPaymentId,
      razorpay_payment_id: body.razorpayPaymentId || null,
      razorpay_order_id: body.razorpayOrderId || null,
      razorpay_signature: body.razorpaySignature || null,
      order_status: body.orderStatus || 'Processing',
      barcode_token: body.barcodeToken || `${orderNumber}-SECURE-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      stages: Array.isArray(body.stages) ? body.stages : [],
      order_date_label: body.orderDate || new Date().toISOString(),
      estimated_delivery_date: body.estimatedDeliveryDate || '',
    };

    const { data: createdOrder, error: orderErr } = await supabase
      .from('orders')
      .insert(orderRow)
      .select('*')
      .single();

    if (orderErr || !createdOrder) {
      res.status(400).json({ message: orderErr?.message || 'Could not create order.' });
      return;
    }

    if (items.length > 0) {
      const orderItemsPayload = items.map((item: any) => ({
        order_id: createdOrder.id,
        user_id: req.user!.id,
        product_id: item.product?.id || item.customization?.productId || 'deluxe-black-book',
        document_id: item.document?.id && /^[0-9a-f-]{36}$/i.test(item.document.id) ? item.document.id : null,
        product_snapshot: item.product || {},
        customization: item.customization || {},
        pricing: item.pricing || {},
        document_snapshot: item.document || {},
        copies: Number(item.customization?.copies || 1),
      }));

      await supabase.from('order_items').insert(orderItemsPayload);
    }

    if (orderRow.razorpay_order_id) {
      await supabase
        .from('payment_transactions')
        .update({ order_id: createdOrder.id })
        .eq('razorpay_order_id', orderRow.razorpay_order_id);
    }

    // Clear user's cart & add an order confirmation notification
    await supabase.from('cart_items').delete().eq('user_id', req.user!.id);
    await supabase.from('notifications').insert({
      user_id: req.user!.id,
      title: `Order Confirmed: ${orderNumber}`,
      message: `Your Black Book order (${orderNumber}) of ₹${orderRow.total_amount} has been placed and queued for printing.`,
      type: 'order',
      read: false,
      link_screen: 'my_orders',
    });

    res.status(201).json({ order: createdOrder });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Order creation failed.' });
  }
});

/**
 * PATCH /api/orders/:id/stage
 * Updates order status and tracking stages.
 */
router.patch('/:id/stage', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { orderStatus, stages } = req.body as { orderStatus?: string; stages?: unknown[] };

    const { data, error } = await supabase
      .from('orders')
      .update({
        ...(orderStatus ? { order_status: orderStatus } : {}),
        ...(stages ? { stages } : {}),
      })
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }
    res.json({ order: data });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Failed to update order tracking.' });
  }
});

export default router;
