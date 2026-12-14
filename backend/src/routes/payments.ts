import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import Razorpay from 'razorpay';
import { getSupabaseAdmin, isSupabaseConfigured } from '../lib/supabaseAdmin';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

function getRazorpayInstance(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in backend environment.');
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function verifyHmacSignature(payload: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * POST /api/payments/create-order
 * Creates an authentic Razorpay Order via Razorpay Orders API and logs it in Supabase.
 */
router.post('/create-order', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      amount,
      currency = 'INR',
      receipt,
      paymentMode = 'all',
      notes = {},
    } = req.body as {
      amount?: number;
      currency?: string;
      receipt?: string;
      paymentMode?: string;
      notes?: Record<string, string>;
    };

    const amountPaise = Math.round(Number(amount || 0));
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      res.status(400).json({ message: 'Valid payment amount in paise (>= 100) is required.' });
      return;
    }

    const rzp = getRazorpayInstance();
    const safeReceipt = (receipt || `pb_${Date.now()}`).slice(0, 40);

    const order = await rzp.orders.create({
      amount: amountPaise,
      currency,
      receipt: safeReceipt,
      notes: {
        ...notes,
        app: 'print-bizz',
        payment_mode: paymentMode,
        user_id: req.user?.id || 'guest',
      },
    });

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      await supabase.from('payment_transactions').upsert(
        {
          user_id: req.user?.id || null,
          razorpay_order_id: order.id,
          amount_paise: amountPaise,
          currency,
          receipt: safeReceipt,
          payment_mode: paymentMode,
          status: 'created',
          raw_payload: order as any,
        },
        { onConflict: 'razorpay_order_id' }
      );
    }

    res.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      status: order.status,
      keyId: process.env.RAZORPAY_KEY_ID?.trim(),
    });
  } catch (err: any) {
    res.status(500).json({ message: err?.error?.description || err?.message || 'Failed to create Razorpay order.' });
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay HMAC SHA-256 signature and fetches live payment method metadata.
 */
router.post('/verify', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      orderId?: string;
    };

    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      res.status(503).json({ verified: false, message: 'RAZORPAY_KEY_SECRET is not configured on backend.' });
      return;
    }

    if (!razorpay_payment_id) {
      res.status(400).json({ verified: false, message: 'razorpay_payment_id is required.' });
      return;
    }

    let signatureVerified = false;

    if (razorpay_order_id && razorpay_signature) {
      signatureVerified = verifyHmacSignature(
        `${razorpay_order_id}|${razorpay_payment_id}`,
        razorpay_signature,
        keySecret
      );
      if (!signatureVerified) {
        res.status(400).json({ verified: false, message: 'Razorpay signature verification failed.' });
        return;
      }
    }

    // Fetch authoritative payment status from Razorpay API
    const rzp = getRazorpayInstance();
    const paymentDetails: any = await rzp.payments.fetch(razorpay_payment_id);

    const isPaymentValidStatus = ['authorized', 'captured'].includes(paymentDetails?.status);
    if (!isPaymentValidStatus) {
      res.status(400).json({
        verified: false,
        message: `Payment is in "${paymentDetails?.status || 'unknown'}" state and not captured/authorized.`,
      });
      return;
    }

    // Auto-capture if payment is authorized but not yet captured
    let finalPayment = paymentDetails;
    if (paymentDetails.status === 'authorized') {
      try {
        finalPayment = await rzp.payments.capture(
          razorpay_payment_id,
          paymentDetails.amount,
          paymentDetails.currency || 'INR'
        );
      } catch {
        // Keep authorized details if already auto-captured
      }
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      await supabase.from('payment_transactions').upsert(
        {
          user_id: req.user?.id || null,
          order_id: orderId || null,
          razorpay_order_id: razorpay_order_id || finalPayment.order_id || null,
          razorpay_payment_id,
          razorpay_signature: razorpay_signature || null,
          amount_paise: Number(finalPayment.amount || 0),
          currency: finalPayment.currency || 'INR',
          method: finalPayment.method || '',
          upi_vpa: finalPayment.vpa || '',
          bank: finalPayment.bank || '',
          wallet: finalPayment.wallet || '',
          card_last4: finalPayment.card?.last4 || '',
          status: finalPayment.status === 'captured' ? 'captured' : 'authorized',
          signature_verified: signatureVerified || isPaymentValidStatus,
          raw_payload: finalPayment,
        },
        { onConflict: 'razorpay_order_id' }
      );
    }

    res.json({
      verified: true,
      razorpay_payment_id,
      razorpay_order_id: razorpay_order_id || finalPayment.order_id,
      method: finalPayment.method,
      vpa: finalPayment.vpa || null,
      bank: finalPayment.bank || null,
      wallet: finalPayment.wallet || null,
      cardLast4: finalPayment.card?.last4 || null,
      status: finalPayment.status,
      amount: finalPayment.amount,
    });
  } catch (err: any) {
    res.status(500).json({
      verified: false,
      message: err?.error?.description || err?.message || 'Razorpay verification failed.',
    });
  }
});

/**
 * GET /api/payments/:paymentId
 * Fetches payment status & method details from Razorpay.
 */
router.get('/:paymentId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rzp = getRazorpayInstance();
    const payment = await rzp.payments.fetch(String(req.params.paymentId));
    res.json({ payment });
  } catch (err: any) {
    res.status(400).json({ message: err?.error?.description || err?.message || 'Could not fetch payment.' });
  }
});

/**
 * POST /api/payments/refund
 * Initiates a full or partial refund for a captured Razorpay payment.
 */
router.post('/refund', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { razorpay_payment_id, amountPaise, notes } = req.body as {
      razorpay_payment_id?: string;
      amountPaise?: number;
      notes?: Record<string, string>;
    };

    if (!razorpay_payment_id) {
      res.status(400).json({ message: 'razorpay_payment_id is required.' });
      return;
    }

    const rzp = getRazorpayInstance();
    const refund = await rzp.payments.refund(razorpay_payment_id, {
      ...(amountPaise ? { amount: Math.round(amountPaise) } : {}),
      ...(notes ? { notes } : {}),
    });

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from('payment_transactions')
        .update({ status: 'refunded', raw_payload: refund as any })
        .eq('razorpay_payment_id', razorpay_payment_id);

      await supabase
        .from('orders')
        .update({ payment_status: 'REFUNDED', order_status: 'Cancelled' })
        .eq('razorpay_payment_id', razorpay_payment_id);
    }

    res.json({ refund });
  } catch (err: any) {
    res.status(500).json({ message: err?.error?.description || err?.message || 'Refund failed.' });
  }
});

/**
 * POST /api/payments/webhook
 * Razorpay Webhook receiver (requires raw body buffer attached in index.ts).
 */
router.post('/webhook', async (req: Request & { rawBody?: Buffer }, res: Response) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    const signature = req.headers['x-razorpay-signature'] as string | undefined;

    if (!webhookSecret) {
      res.status(503).json({ message: 'RAZORPAY_WEBHOOK_SECRET not configured.' });
      return;
    }
    if (!signature || !req.rawBody) {
      res.status(400).json({ message: 'Missing webhook signature or raw body.' });
      return;
    }

    const isValid = verifyHmacSignature(req.rawBody.toString('utf8'), signature, webhookSecret);
    if (!isValid) {
      res.status(400).json({ message: 'Invalid Razorpay webhook signature.' });
      return;
    }

    const event = req.body;
    const eventType: string = event?.event || '';
    const paymentEntity = event?.payload?.payment?.entity;

    if (isSupabaseConfigured() && paymentEntity) {
      const supabase = getSupabaseAdmin();
      const rzpOrderId = paymentEntity.order_id;
      const rzpPaymentId = paymentEntity.id;

      if (eventType === 'payment.captured' || eventType === 'payment.authorized') {
        await supabase.from('payment_transactions').upsert(
          {
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: rzpPaymentId,
            amount_paise: Number(paymentEntity.amount || 0),
            currency: paymentEntity.currency || 'INR',
            method: paymentEntity.method || '',
            upi_vpa: paymentEntity.vpa || '',
            bank: paymentEntity.bank || '',
            wallet: paymentEntity.wallet || '',
            card_last4: paymentEntity.card?.last4 || '',
            status: eventType === 'payment.captured' ? 'captured' : 'authorized',
            signature_verified: true,
            raw_payload: event,
          },
          { onConflict: 'razorpay_order_id' }
        );

        if (rzpOrderId) {
          await supabase
            .from('orders')
            .update({ payment_status: 'PAID', razorpay_payment_id: rzpPaymentId })
            .eq('razorpay_order_id', rzpOrderId);
        }
      } else if (eventType === 'payment.failed') {
        await supabase.from('payment_transactions').upsert(
          {
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: rzpPaymentId,
            amount_paise: Number(paymentEntity.amount || 0),
            currency: paymentEntity.currency || 'INR',
            status: 'failed',
            error_code: paymentEntity.error_code || null,
            error_description: paymentEntity.error_description || null,
            raw_payload: event,
          },
          { onConflict: 'razorpay_order_id' }
        );
      } else if (eventType === 'refund.processed') {
        await supabase
          .from('payment_transactions')
          .update({ status: 'refunded', raw_payload: event })
          .eq('razorpay_payment_id', rzpPaymentId);
      }
    }

    res.json({ received: true });
  } catch (err: any) {
    res.status(500).json({ message: err?.message || 'Webhook processing error.' });
  }
});

export default router;
