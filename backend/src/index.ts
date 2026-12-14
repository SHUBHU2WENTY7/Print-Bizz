import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import ordersRoutes from './routes/orders';
import paymentsRoutes from './routes/payments';
import catalogAndUserRoutes from './routes/catalogAndUser';
import { isSupabaseConfigured } from './lib/supabaseAdmin';

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((o: string) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);

// Preserve rawBody for Razorpay webhook signature verification
app.use(
  express.json({
    limit: '25mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      if (req.originalUrl.startsWith('/api/payments/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'print-bizz-backend',
    supabaseConfigured: isSupabaseConfigured(),
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api', catalogAndUserRoutes);

app.use((err: any, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('[Backend Error]', err);
  res.status(err?.status || 500).json({
    message: err?.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Print Bizz Backend running on http://localhost:${PORT}`);
});
