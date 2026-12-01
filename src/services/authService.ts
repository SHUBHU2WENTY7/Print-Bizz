import { Platform } from 'react-native';

export interface GoogleAuthResult {
  name: string;
  email: string;
  avatar?: string | null;
  googleId: string;
  isLiveOAuth: boolean;
}

export interface OtpSessionResult {
  sessionId: string;
  target: string;
  channel: 'phone' | 'email';
  expiresAt: number;
  demoOtp?: string;
}

interface StoredOtpSession {
  code: string;
  target: string;
  channel: 'phone' | 'email';
  expiresAt: number;
}

const activeOtpSessions = new Map<string, StoredOtpSession>();

const GOOGLE_GSI_SCRIPT_ID = 'google-gsi-client-script';

function loadGoogleGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      reject(new Error('Google GSI script is only available on web.'));
      return;
    }
    if ((window as any).google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.getElementById(GOOGLE_GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')));
      return;
    }
    const script = document.createElement('script');
    script.id = GOOGLE_GSI_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script.'));
    document.head.appendChild(script);
  });
}

export function hasConfiguredGoogleClientId(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim());
}

/**
 * Triggers live Google OAuth2 sign-in via Google Identity Services when
 * EXPO_PUBLIC_GOOGLE_CLIENT_ID is configured.
 */
export async function signInWithGoogleLive(): Promise<GoogleAuthResult> {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  if (!clientId || Platform.OS !== 'web') {
    throw new Error('GOOGLE_OAUTH_FALLBACK');
  }

  await loadGoogleGsiScript();
  const google = (window as any).google;
  if (!google?.accounts?.oauth2) {
    throw new Error('Google Identity Services unavailable.');
  }

  return new Promise<GoogleAuthResult>((resolve, reject) => {
    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (tokenResponse: any) => {
        if (tokenResponse?.error || !tokenResponse?.access_token) {
          reject(new Error(tokenResponse?.error_description || 'Google authentication cancelled.'));
          return;
        }
        try {
          const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
              Authorization: `Bearer ${tokenResponse.access_token}`,
            },
          });
          if (!res.ok) {
            throw new Error('Failed to fetch Google user profile.');
          }
          const profile = await res.json();
          resolve({
            name: profile.name || profile.given_name || 'Student',
            email: profile.email || '',
            avatar: profile.picture || null,
            googleId: profile.sub || `google_${Date.now()}`,
            isLiveOAuth: true,
          });
        } catch (err: any) {
          reject(err);
        }
      },
      error_callback: (err: any) => {
        reject(new Error(err?.message || 'Google popup closed or blocked.'));
      },
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });
}

/**
 * Sends a 6-digit OTP to a phone number or email address.
 * Uses backend endpoint if EXPO_PUBLIC_API_URL is set, otherwise runs a real-time local OTP session.
 */
export async function sendRealtimeOtp(
  rawTarget: string,
  channel: 'phone' | 'email'
): Promise<OtpSessionResult> {
  const target = rawTarget.trim();
  if (channel === 'phone') {
    const digits = target.replace(/\D/g, '');
    if (digits.length < 10) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }
  } else {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      throw new Error('Please enter a valid email address.');
    }
  }

  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (apiUrl) {
    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, channel }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || 'Failed to send OTP.');
    }
    return {
      sessionId: data.sessionId || `otp_${Date.now()}`,
      target,
      channel,
      expiresAt: data.expiresAt || Date.now() + 5 * 60 * 1000,
    };
  }

  // Real-time client OTP session fallback
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const sessionId = `otp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const expiresAt = Date.now() + 5 * 60 * 1000;

  activeOtpSessions.set(sessionId, {
    code,
    target,
    channel,
    expiresAt,
  });

  return {
    sessionId,
    target,
    channel,
    expiresAt,
    demoOtp: code,
  };
}

/**
 * Verifies a 6-digit OTP in real time.
 */
export async function verifyRealtimeOtp(
  sessionId: string,
  code: string
): Promise<{ verified: boolean; target: string; channel: 'phone' | 'email' }> {
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('Please enter the 6-digit verification code.');
  }

  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (apiUrl) {
    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, code: cleanCode }),
    });
    const data = await res.json();
    if (!res.ok || !data?.verified) {
      throw new Error(data?.message || 'Invalid or expired OTP.');
    }
    return {
      verified: true,
      target: data.target || '',
      channel: data.channel || 'phone',
    };
  }

  const session = activeOtpSessions.get(sessionId);
  if (!session) {
    throw new Error('OTP session expired. Please request a new OTP.');
  }
  if (Date.now() > session.expiresAt) {
    activeOtpSessions.delete(sessionId);
    throw new Error('OTP has expired. Please tap Resend OTP.');
  }
  if (session.code !== cleanCode) {
    throw new Error('Incorrect OTP code. Please check and try again.');
  }

  activeOtpSessions.delete(sessionId);
  return {
    verified: true,
    target: session.target,
    channel: session.channel,
  };
}
