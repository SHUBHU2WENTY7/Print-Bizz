import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';
import { getAccessToken } from '../lib/supabase';
import { Order } from '../types';
import {
  ShieldCheck,
  Smartphone,
  CreditCard,
  Lock,
  ArrowLeft,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react-native';

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      resolve(false);
      return;
    }
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.getElementById('razorpay-checkout-js') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export const RazorpayPaymentScreen: React.FC = () => {
  const { pendingCheckout, userProfile, placeOrder, goBack, cart } = useAppStore();

  const [selectedMode, setSelectedMode] = useState<'all' | 'upi'>(
    pendingCheckout?.paymentMode || (pendingCheckout?.paymentMethod === 'UPI' ? 'upi' : 'all')
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentStatusNote, setPaymentStatusNote] = useState<string | null>(null);

  const rzpKey = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID?.trim() || '';
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || '';

  if (!pendingCheckout || cart.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>No Pending Payment Session</Text>
        <TouchableOpacity style={styles.backToCheckoutBtn} onPress={goBack}>
          <Text style={styles.backToCheckoutBtnText}>Return to Checkout</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const mapRzpMethodToOrderMethod = (rawMethod?: string): Order['paymentMethod'] => {
    if (rawMethod === 'upi') return 'UPI';
    if (rawMethod === 'card') return 'Card';
    if (rawMethod === 'netbanking') return 'NetBanking';
    if (rawMethod === 'wallet') return 'Wallet';
    return selectedMode === 'upi' ? 'UPI' : 'Razorpay';
  };

  const handleOpenRealRazorpay = async () => {
    setPaymentError(null);
    setPaymentStatusNote(null);

    if (Platform.OS !== 'web') {
      setPaymentError(
        'Real Razorpay Checkout SDK runs in the web browser here. On iOS/Android native builds, install and link react-native-razorpay.'
      );
      return;
    }

    if (!rzpKey) {
      setPaymentError(
        'Razorpay Key ID (EXPO_PUBLIC_RAZORPAY_KEY_ID) is not configured. Order will NOT be completed without a real Razorpay payment.'
      );
      return;
    }

    setIsProcessing(true);

    try {
      let backendOrderId: string | undefined;
      const accessToken = await getAccessToken().catch(() => null);
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      };

      // Server-side Razorpay Order creation if EXPO_PUBLIC_API_URL is configured
      if (apiUrl) {
        setPaymentStatusNote('Creating secure Razorpay order...');
        const orderRes = await fetch(`${apiUrl.replace(/\/$/, '')}/api/payments/create-order`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            amount: Math.round(pendingCheckout.grandTotal * 100),
            currency: 'INR',
            receipt: `pb_${Date.now()}`,
            paymentMode: selectedMode,
            notes: {
              studentName: userProfile.name || 'Student',
              college: userProfile.college || '',
              deliveryType: pendingCheckout.deliveryType,
            },
          }),
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok || !orderData?.id) {
          throw new Error(orderData?.message || 'Failed to create Razorpay order on server.');
        }
        backendOrderId = orderData.id;
      }

      setPaymentStatusNote('Loading Razorpay Secure Gateway...');
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !(window as any).Razorpay) {
        throw new Error('Could not load Razorpay Checkout SDK (checkout.razorpay.com).');
      }

      const checkoutOptions: Record<string, any> = {
        key: rzpKey,
        amount: Math.round(pendingCheckout.grandTotal * 100),
        currency: 'INR',
        ...(backendOrderId ? { order_id: backendOrderId } : {}),
        name: 'Print Bizz Academic Press',
        description: `Black Book Order (${cart.length} item${cart.length > 1 ? 's' : ''})`,
        prefill: {
          name: userProfile.name || '',
          email: userProfile.email || '',
          contact: userProfile.phone || '',
        },
        notes: {
          college: userProfile.college || '',
          roll_number: userProfile.rollNumber || '',
        },
        theme: { color: '#072654' },
      };

      if (selectedMode === 'upi') {
        checkoutOptions.method = {
          upi: true,
          card: false,
          netbanking: false,
          wallet: false,
          emi: false,
          paylater: false,
        };
        checkoutOptions.config = {
          display: {
            blocks: {
              upi: {
                name: 'Pay via UPI (GPay, PhonePe, Paytm, QR)',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.upi'],
            preferences: { show_default_blocks: false },
          },
        };
      } else {
        checkoutOptions.method = {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
          emi: true,
          paylater: true,
        };
      }

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        const rzp = new (window as any).Razorpay({
          ...checkoutOptions,
          handler: async (response: any) => {
            if (settled) return;
            settled = true;

            try {
              const paymentId = response?.razorpay_payment_id;
              if (!paymentId) {
                throw new Error('Razorpay did not return a payment ID.');
              }

              let verifiedMethod: string | undefined;

              // Verify cryptographic HMAC signature via backend if EXPO_PUBLIC_API_URL is configured
              if (apiUrl) {
                setPaymentStatusNote('Verifying Razorpay payment signature...');
                const verifyRes = await fetch(`${apiUrl.replace(/\/$/, '')}/api/payments/verify`, {
                  method: 'POST',
                  headers: authHeaders,
                  body: JSON.stringify({
                    razorpay_payment_id: paymentId,
                    razorpay_order_id: response.razorpay_order_id || backendOrderId,
                    razorpay_signature: response.razorpay_signature,
                  }),
                });
                const verifyData = await verifyRes.json();
                if (!verifyRes.ok || !verifyData?.verified) {
                  throw new Error(verifyData?.message || 'Razorpay signature verification failed.');
                }
                verifiedMethod = verifyData.method;
              }

              await placeOrder(
                mapRzpMethodToOrderMethod(verifiedMethod),
                pendingCheckout.deliveryInstructions,
                {
                  deliveryType: pendingCheckout.deliveryType,
                  deliverySpeed: pendingCheckout.deliverySpeed,
                  razorpayPaymentId: paymentId,
                  razorpayOrderId: response.razorpay_order_id || backendOrderId,
                  razorpaySignature: response.razorpay_signature,
                }
              );
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => {
              if (settled) return;
              settled = true;
              reject(new Error('Razorpay payment window closed before payment completion. Your order was NOT placed.'));
            },
          },
        });

        rzp.on('payment.failed', (failure: any) => {
          if (settled) return;
          settled = true;
          const desc =
            failure?.error?.description ||
            failure?.error?.reason ||
            'Razorpay payment failed. Your order was NOT placed.';
          reject(new Error(desc));
        });

        setPaymentStatusNote(
          selectedMode === 'upi'
            ? 'Complete UPI payment in the Razorpay window...'
            : 'Complete payment in the Razorpay Checkout window...'
        );
        rzp.open();
      });
    } catch (err: any) {
      setPaymentError(err?.message || 'Razorpay payment failed or was cancelled.');
      setPaymentStatusNote(null);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.contentWrap}>
        <TouchableOpacity style={styles.backLinkRow} onPress={goBack}>
          <ArrowLeft size={16} color={COLORS.navy} />
          <Text style={styles.backLinkText}>Back to Checkout</Text>
        </TouchableOpacity>

        <View style={styles.rzpCard}>
          {/* Merchant Header */}
          <View style={styles.rzpHeader}>
            <View style={styles.rzpMerchantRow}>
              <View style={styles.rzpLogoBox}>
                <Text style={styles.rzpLogoText}>PB</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rzpMerchantName}>Print Bizz Academic Press</Text>
                <View style={styles.rzpTrustedRow}>
                  <ShieldCheck size={12} color="#34D399" />
                  <Text style={styles.rzpTrustedText}>Razorpay Live UPI Gateway</Text>
                </View>
              </View>
              <View style={styles.rzpAmountCol}>
                <Text style={styles.rzpAmountLabel}>PAYABLE</Text>
                <Text style={styles.rzpAmountValue}>₹{pendingCheckout.grandTotal}</Text>
              </View>
            </View>

            <View style={styles.rzpBreakdownStrip}>
              <Text style={styles.rzpBreakdownText}>
                Subtotal: ₹{pendingCheckout.subtotal} • Delivery: ₹{pendingCheckout.deliveryFee}
                {pendingCheckout.homeDeliveryCharge > 0
                  ? ` (incl. ₹${pendingCheckout.homeDeliveryCharge} Home Delivery)`
                  : ''}{' '}
                • GST: ₹{pendingCheckout.gstTax}
              </Text>
            </View>
          </View>

          <View style={styles.prefillBar}>
            <Text style={styles.prefillText}>
              Paying as <Text style={{ fontWeight: '800' }}>{userProfile.name || 'Student'}</Text>
              {userProfile.phone ? ` • ${userProfile.phone}` : ''}
              {userProfile.email ? ` • ${userProfile.email}` : ''}
            </Text>
          </View>

          <View style={styles.body}>
            {/* Mode Switcher */}
            <View style={styles.modeTabsRow}>
              <TouchableOpacity
                style={[styles.modeTab, selectedMode === 'all' && styles.modeTabActive]}
                onPress={() => setSelectedMode('all')}
              >
                <CreditCard size={14} color={selectedMode === 'all' ? COLORS.white : '#072654'} />
                <Text style={[styles.modeTabText, selectedMode === 'all' && styles.modeTabTextActive]}>
                  All Modes (Card / UPI / NetBanking)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, selectedMode === 'upi' && styles.modeTabActive]}
                onPress={() => setSelectedMode('upi')}
              >
                <Smartphone size={14} color={selectedMode === 'upi' ? COLORS.white : '#072654'} />
                <Text style={[styles.modeTabText, selectedMode === 'upi' && styles.modeTabTextActive]}>
                  Express UPI Only
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.upiOnlyCard}>
              {selectedMode === 'upi' ? (
                <Smartphone size={20} color="#072654" />
              ) : (
                <CreditCard size={20} color="#072654" />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.upiOnlyTitle}>
                  {selectedMode === 'upi'
                    ? 'Express UPI Payment (via Razorpay)'
                    : 'All Razorpay Payment Modes Enabled'}
                </Text>
                <Text style={styles.upiOnlySub}>
                  {selectedMode === 'upi'
                    ? 'Pay using Google Pay, PhonePe, Paytm, BHIM, or UPI QR inside the official Razorpay Checkout window.'
                    : 'Pay via UPI (GPay, PhonePe, QR), Credit/Debit Cards, NetBanking, Wallets, or PayLater inside Razorpay Checkout.'}
                </Text>
              </View>
            </View>

            {!rzpKey && (
              <View style={styles.configWarningBox}>
                <AlertTriangle size={16} color="#B45309" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.configWarningTitle}>Razorpay Key ID Required</Text>
                  <Text style={styles.configWarningText}>
                    Set <Text style={{ fontWeight: '800' }}>EXPO_PUBLIC_RAZORPAY_KEY_ID</Text> in your{' '}
                    <Text style={{ fontWeight: '800' }}>.env</Text> file (e.g. from Razorpay Dashboard) to launch real Razorpay Checkout. Orders cannot complete without verified payment.
                  </Text>
                </View>
              </View>
            )}

            {paymentStatusNote && (
              <View style={styles.statusBanner}>
                <ActivityIndicator size="small" color="#072654" />
                <Text style={styles.statusBannerText}>{paymentStatusNote}</Text>
              </View>
            )}

            {paymentError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{paymentError}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.payNowBtn, (!rzpKey || isProcessing) && styles.payNowBtnDisabled]}
              onPress={handleOpenRealRazorpay}
              disabled={isProcessing}
              activeOpacity={0.88}
            >
              {isProcessing ? (
                <View style={styles.processingRow}>
                  <ActivityIndicator size="small" color={COLORS.white} />
                  <Text style={styles.payNowBtnText}>Waiting for Razorpay UPI...</Text>
                </View>
              ) : (
                <View style={styles.processingRow}>
                  <Lock size={16} color={COLORS.white} />
                  <Text style={styles.payNowBtnText}>
                    {selectedMode === 'upi'
                      ? `Open Razorpay UPI • ₹${pendingCheckout.grandTotal}`
                      : `Pay with Razorpay • ₹${pendingCheckout.grandTotal}`}
                  </Text>
                  <ExternalLink size={15} color={COLORS.white} />
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.rzpFooterNote}>
              <ShieldCheck size={14} color={COLORS.success} />
              <Text style={styles.rzpFooterText}>
                Order is confirmed ONLY after Razorpay returns a verified payment ID.
              </Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentWrap: {
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.base,
    paddingBottom: 60,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 14,
  },
  backToCheckoutBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  backToCheckoutBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  backLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  backLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  rzpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.12)',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  rzpHeader: {
    backgroundColor: '#072654',
    padding: SPACING.lg,
  },
  rzpMerchantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rzpLogoBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.darkOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rzpLogoText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '900',
  },
  rzpMerchantName: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  rzpTrustedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  rzpTrustedText: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '600',
  },
  rzpAmountCol: {
    alignItems: 'flex-end',
  },
  rzpAmountLabel: {
    color: '#93C5FD',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  rzpAmountValue: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '900',
  },
  rzpBreakdownStrip: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  rzpBreakdownText: {
    color: '#DBEAFE',
    fontSize: 11,
    fontWeight: '600',
  },
  prefillBar: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  prefillText: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
  },
  body: {
    padding: SPACING.lg,
    gap: 12,
  },
  modeTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  modeTabActive: {
    backgroundColor: '#072654',
    borderColor: '#072654',
  },
  modeTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#072654',
  },
  modeTabTextActive: {
    color: COLORS.white,
  },
  upiOnlyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  upiOnlyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#072654',
    marginBottom: 2,
  },
  upiOnlySub: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
    lineHeight: 16,
  },
  configWarningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  configWarningTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 2,
  },
  configWarningText: {
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: '#F1F5F9',
  },
  statusBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#072654',
  },
  errorBox: {
    backgroundColor: '#FFDAD6',
    borderWidth: 1,
    borderColor: '#BA1A1A',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#93000A',
  },
  payNowBtn: {
    backgroundColor: '#1E6BFF',
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payNowBtnDisabled: {
    backgroundColor: '#64748B',
  },
  processingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  payNowBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  rzpFooterNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  rzpFooterText: {
    fontSize: 11,
    color: COLORS.secondaryText,
    textAlign: 'center',
  },
});
