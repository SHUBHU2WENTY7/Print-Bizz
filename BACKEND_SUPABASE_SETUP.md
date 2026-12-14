# Print Bizz — Supabase, Backend & Razorpay Setup Guide

## 1. Run the Supabase SQL Schema
1. Open your Supabase project -> **SQL Editor** -> **New Query**.
2. Paste and run the entire contents of `supabase/schema.sql`.
3. This creates:
   - Tables: `profiles`, `products`, `addresses`, `documents`, `cart_items`, `orders`, `order_items`, `payment_transactions`, `wishlists`, `notifications`, `support_tickets`, `recent_searches`
   - Row Level Security (RLS) policies on every user table (`auth.uid() = user_id`) and public read on `products`
   - `handle_new_user()` trigger to auto-create profiles on Google OAuth or OTP signup
   - Private Storage buckets: `documents` (100 MB) and `student-id-cards` (10 MB) with per-user folder RLS
   - Default `deluxe-black-book` seed product

---

## 2. Configure Supabase Authentication (Google Auth + OTP Auth)

### A. Google OAuth
1. In **Google Cloud Console** -> **APIs & Services** -> **Credentials**, create an **OAuth 2.0 Client ID** (Web application).
2. Add your Supabase callback URL to **Authorized redirect URIs**:
   - `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`
3. In **Supabase Dashboard** -> **Authentication** -> **Providers** -> **Google**:
   - Enable Google provider
   - Paste **Client ID** and **Client Secret**
4. In **Supabase Dashboard** -> **Authentication** -> **URL Configuration**:
   - Set **Site URL** (e.g. `http://localhost:8081` for local web dev)
   - Add **Redirect URLs**:
     - `http://localhost:8081/**`
     - `printbizz://**` (for Expo native iOS/Android builds)

### B. Email OTP & Phone (SMS) OTP
1. **Email OTP**:
   - In **Supabase Dashboard** -> **Authentication** -> **Providers** -> **Email**, ensure **Enable Email provider** is ON.
   - In **Authentication** -> **Email Templates** -> **Magic Link**, make sure the template uses `{{ .Token }}` (6-digit OTP code) instead of only `{{ .ConfirmationURL }}` if you want 6-digit code entry.
2. **Phone SMS OTP**:
   - In **Supabase Dashboard** -> **Authentication** -> **Providers** -> **Phone**, enable **Phone provider** and configure your SMS provider (e.g. Twilio / MessageBird / Vonage).
   - 10-digit Indian phone numbers entered in the app are automatically formatted as `+91XXXXXXXXXX`.

---

## 3. Configure Environment Variables

### Frontend (`.env` in project root, copy from `.env.example`)
```env
EXPO_PUBLIC_SUPABASE_URL=https://<YOUR_PROJECT_REF>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<YOUR_SUPABASE_ANON_KEY>
EXPO_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=<OPTIONAL_MAPS_KEY>
```

### Backend (`backend/.env`, copy from `backend/.env.example`)
```env
PORT=4000
FRONTEND_ORIGIN=http://localhost:8081
SUPABASE_URL=https://<YOUR_PROJECT_REF>.supabase.co
SUPABASE_ANON_KEY=<YOUR_SUPABASE_ANON_KEY>
SUPABASE_SERVICE_ROLE_KEY=<YOUR_SUPABASE_SERVICE_ROLE_KEY>
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=<YOUR_RAZORPAY_KEY_SECRET>
RAZORPAY_WEBHOOK_SECRET=<YOUR_RAZORPAY_WEBHOOK_SECRET>
```

---

## 4. Razorpay Setup (All Modes + Signature Verification + Webhooks)
1. Get `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from **Razorpay Dashboard -> Settings -> API Keys**.
2. In **Checkout** and **Razorpay Payment** screens, customers can pay using:
   - **All Modes**: UPI (GPay, PhonePe, Paytm, QR), Credit/Debit Cards, NetBanking, Wallets, EMI/PayLater
   - **Express UPI Only**: Direct UPI QR & Intent mode
3. The backend (`backend/src/routes/payments.ts`):
   - `POST /api/payments/create-order` creates a Razorpay Order and logs it in `payment_transactions`.
   - `POST /api/payments/verify` verifies `HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id)` with `RAZORPAY_KEY_SECRET`, fetches live payment method metadata from Razorpay, and marks the transaction captured.
   - `POST /api/payments/webhook` validates `x-razorpay-signature` and syncs `payment.captured`, `payment.failed`, and `refund.processed` events to Supabase.
   - `POST /api/payments/refund` processes refunds via Razorpay Refunds API.

---

## 5. Run Locally
```bash
# Terminal 1: Start Backend API
cd backend
npm install
npm run dev

# Terminal 2: Start Expo App
npx expo start
```
