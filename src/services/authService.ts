import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export interface GoogleAuthResult {
  name: string;
  email: string;
  avatar?: string | null;
  googleId: string;
  isLiveOAuth: boolean;
  redirectInitiated?: boolean;
}

export interface OtpSessionResult {
  sessionId: string;
  target: string;
  channel: 'phone' | 'email';
  expiresAt: number;
  provider: 'supabase' | 'backend' | 'local_demo';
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

export function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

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
  return Boolean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim()) || isSupabaseConfigured();
}

function parseParamsFromCallbackUrl(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const parts = url.split(/[?#]/);
  for (let i = 1; i < parts.length; i++) {
    const segment = parts[i];
    if (!segment) continue;
    segment.split('&').forEach((pair) => {
      const [k, v] = pair.split('=');
      if (k && v !== undefined) {
        params[decodeURIComponent(k)] = decodeURIComponent(v);
      }
    });
  }
  return params;
}

/**
 * Triggers Google Sign-In via Supabase OAuth (preferred) or Google Identity Services fallback.
 */
export async function signInWithGoogleLive(): Promise<GoogleAuthResult> {
  if (isSupabaseConfigured() && supabase) {
    const redirectTo =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.origin
        : Linking.createURL('auth/callback');

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
      if (error) throw new Error(error.message);
      // Browser will redirect to Google and return to window.location.origin
      return {
        name: '',
        email: '',
        avatar: null,
        googleId: 'supabase_oauth_redirect',
        isLiveOAuth: true,
        redirectInitiated: true,
      };
    }

    // Native iOS / Android OAuth via expo-web-browser
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data?.url) throw new Error('Supabase did not return an OAuth URL.');

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      throw new Error('Google sign-in was cancelled.');
    }

    const params = parseParamsFromCallbackUrl(result.url);
    if (params.code) {
      const { data: exchangeData, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(params.code);
      if (exchangeErr) throw new Error(exchangeErr.message);
      const u = exchangeData.user;
      return {
        name: u?.user_metadata?.full_name || u?.user_metadata?.name || 'Student',
        email: u?.email || '',
        avatar: u?.user_metadata?.avatar_url || u?.user_metadata?.picture || null,
        googleId: u?.id || '',
        isLiveOAuth: true,
      };
    }

    if (params.access_token && params.refresh_token) {
      const { data: sessData, error: sessErr } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (sessErr) throw new Error(sessErr.message);
      const u = sessData.user;
      return {
        name: u?.user_metadata?.full_name || u?.user_metadata?.name || 'Student',
        email: u?.email || '',
        avatar: u?.user_metadata?.avatar_url || u?.user_metadata?.picture || null,
        googleId: u?.id || '',
        isLiveOAuth: true,
      };
    }

    throw new Error('Could not extract Supabase session tokens from Google OAuth callback.');
  }

  // Fallback: Direct Google GSI when Supabase is not configured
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
 * Sends a 6-digit OTP via Supabase Auth (Phone SMS or Email OTP),
 * falling back to backend API or local demo session when unconfigured.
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

  if (isSupabaseConfigured() && supabase) {
    if (channel === 'phone') {
      const normalized = normalizeIndianPhone(target);
      const { error } = await supabase.auth.signInWithOtp({
        phone: normalized,
      });
      if (error) {
        throw new Error(error.message || 'Failed to send SMS OTP via Supabase.');
      }
      return {
        sessionId: `supa_phone_${normalized}`,
        target: normalized,
        channel: 'phone',
        expiresAt: Date.now() + 5 * 60 * 1000,
        provider: 'supabase',
      };
    } else {
      const cleanEmail = target.toLowerCase();
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
        },
      });
      if (error) {
        throw new Error(error.message || 'Failed to send Email OTP via Supabase.');
      }
      return {
        sessionId: `supa_email_${cleanEmail}`,
        target: cleanEmail,
        channel: 'email',
        expiresAt: Date.now() + 5 * 60 * 1000,
        provider: 'supabase',
      };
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
      provider: 'backend',
    };
  }

  // Local client demo fallback when neither Supabase nor backend URL is configured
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
    provider: 'local_demo',
    demoOtp: code,
  };
}

/**
 * Verifies a 6-digit OTP via Supabase Auth, backend API, or local fallback.
 */
export async function verifyRealtimeOtp(
  sessionId: string,
  code: string
): Promise<{ verified: boolean; target: string; channel: 'phone' | 'email'; userId?: string }> {
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('Please enter the 6-digit verification code.');
  }

  if (isSupabaseConfigured() && supabase && sessionId.startsWith('supa_')) {
    if (sessionId.startsWith('supa_phone_')) {
      const phone = sessionId.replace('supa_phone_', '');
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token: cleanCode,
        type: 'sms',
      });
      if (error || !data?.session) {
        throw new Error(error?.message || 'Invalid or expired SMS OTP.');
      }
      return {
        verified: true,
        target: phone,
        channel: 'phone',
        userId: data.user?.id,
      };
    }

    if (sessionId.startsWith('supa_email_')) {
      const email = sessionId.replace('supa_email_', '');
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: cleanCode,
        type: 'email',
      });
      if (error || !data?.session) {
        throw new Error(error?.message || 'Invalid or expired Email OTP.');
      }
      return {
        verified: true,
        target: email,
        channel: 'email',
        userId: data.user?.id,
      };
    }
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
      userId: data.user?.id,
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

export async function signOutSupabase(): Promise<void> {
  if (!isSupabaseConfigured() || !supabase) return;
  await supabase.auth.signOut();
}
