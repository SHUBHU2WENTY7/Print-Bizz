import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';
import {
  INDIAN_STATES,
  CITIES_BY_STATE,
  UNIVERSITIES_LIST,
  UniversityItem,
} from '../constants/indianEducationData';
import {
  signInWithGoogleLive,
  hasConfiguredGoogleClientId,
  sendRealtimeOtp,
  verifyRealtimeOtp,
} from '../services/authService';
import { isSupabaseConfigured } from '../lib/supabase';
import { TermsModal } from '../components/TermsModal';
import { GoogleMapCollegePicker, MapPickedCollege } from '../components/GoogleMapCollegePicker';
import {
  BookOpen,
  CheckCircle2,
  UploadCloud,
  MapPin,
  GraduationCap,
  User,
  Mail,
  Phone,
  Building,
  IdCard,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Clock,
  Calendar,
  FileText,
} from 'lucide-react-native';

const YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  'Final Year (4th Yr)',
  'PG Year 1',
  'PG Year 2',
];

const SEMESTER_OPTIONS = [
  'Sem 1',
  'Sem 2',
  'Sem 3',
  'Sem 4',
  'Sem 5',
  'Sem 6',
  'Sem 7',
  'Sem 8',
];

export const AuthOnboardingScreen: React.FC = () => {
  const { registerUser, updateUserProfile, userProfile } = useAppStore();

  // Stage management: 'auth' -> TermsModal -> 'college_details'
  const [stage, setStage] = useState<'auth' | 'college_details'>(
    userProfile.isRegistered && userProfile.termsAccepted ? 'college_details' : 'auth'
  );
  const [termsAccepted, setTermsAccepted] = useState<boolean>(Boolean(userProfile.termsAccepted));
  const [termsAcceptedAt, setTermsAcceptedAt] = useState<string>(userProfile.termsAcceptedAt || '');
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);

  // Auth State
  const [authTab, setAuthTab] = useState<'google' | 'otp'>('google');
  const [authProvider, setAuthProvider] = useState<'google' | 'otp' | 'google+otp' | undefined>(
    userProfile.authProvider
  );
  const [googleEmail, setGoogleEmail] = useState(userProfile.googleEmail || '');
  const [googleAvatar, setGoogleAvatar] = useState<string | null>(userProfile.googleAvatar || null);
  const [showGoogleFallbackForm, setShowGoogleFallbackForm] = useState(false);
  const [googleFallbackEmail, setGoogleFallbackEmail] = useState('');
  const [googleFallbackName, setGoogleFallbackName] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // OTP State
  const [otpChannel, setOtpChannel] = useState<'phone' | 'email'>('phone');
  const [otpTarget, setOtpTarget] = useState(userProfile.phone || '');
  const [otpSessionId, setOtpSessionId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [demoOtpToast, setDemoOtpToast] = useState<string | null>(null);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isOtpSending, setIsOtpSending] = useState(false);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Student Details State
  const [name, setName] = useState(userProfile.name || '');
  const [email, setEmail] = useState(userProfile.email || '');
  const [phone, setPhone] = useState(userProfile.phone || '');
  const [rollNumber, setRollNumber] = useState(userProfile.rollNumber || userProfile.seatNumber || '');
  const [year, setYear] = useState(userProfile.year || 'Final Year (4th Yr)');
  const [semester, setSemester] = useState(userProfile.semester || 'Sem 8');

  // College Locator & Address State
  const [selectedState, setSelectedState] = useState(userProfile.state || 'Maharashtra');
  const [selectedCity, setSelectedCity] = useState(userProfile.city || 'Mumbai');
  const [pincode, setPincode] = useState(userProfile.pincode || '');
  const [selectedUniversity, setSelectedUniversity] = useState(userProfile.university || '');
  const [selectedCollege, setSelectedCollege] = useState(userProfile.college || '');
  const [collegeAddress, setCollegeAddress] = useState(userProfile.collegeAddress || '');

  const [showStatePicker, setShowStatePicker] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [showUnivPicker, setShowUnivPicker] = useState(false);
  const [univSearch, setUnivSearch] = useState('');

  const [idCardFront, setIdCardFront] = useState<string | null>(userProfile.idCardFront || null);
  const [idCardBack, setIdCardBack] = useState<string | null>(userProfile.idCardBack || null);
  const [formError, setFormError] = useState<string | null>(null);

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  // OTP countdown timer
  useEffect(() => {
    if (otpCountdown <= 0) return;
    const timer = setTimeout(() => setOtpCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const effectiveGoogleEmail = googleEmail || userProfile.googleEmail || '';
  const effectiveGoogleAvatar = googleAvatar || userProfile.googleAvatar || null;
  const effectiveAuthProvider = authProvider || userProfile.authProvider;
  const effectiveName = name || userProfile.name || '';
  const effectiveEmail = email || userProfile.email || '';
  const effectivePhone = phone || userProfile.phone || '';
  const [termsDismissed, setTermsDismissed] = useState(false);
  const effectiveShowTerms =
    showTermsModal || (Boolean(userProfile.googleEmail) && !termsAccepted && !termsDismissed && stage === 'auth');

  const handleMapLocationPicked = useCallback((loc: MapPickedCollege) => {
    setSelectedCollege(loc.name);
    setCollegeAddress(loc.fullFormattedAddress);
    if (loc.state) setSelectedState(loc.state);
    if (loc.city) setSelectedCity(loc.city);
    if (loc.pincode) setPincode(loc.pincode);
    if (loc.university) setSelectedUniversity(loc.university);
  }, []);

  const proceedAfterAuth = () => {
    if (!termsAccepted) {
      setShowTermsModal(true);
    } else {
      setStage('college_details');
    }
  };

  // Google Sign-In (works in Auth stage AND post-agreement "Add Google" stage)
  const handleGoogleAuthPress = async (isLinkingAfterAgreement = false) => {
    setAuthError(null);
    setIsGoogleLoading(true);
    try {
      if (hasConfiguredGoogleClientId() && (Platform.OS === 'web' || isSupabaseConfigured())) {
        const result = await signInWithGoogleLive();
        if (result.redirectInitiated) {
          return;
        }
        setGoogleEmail(result.email);
        setGoogleAvatar(result.avatar || null);
        if (!name && result.name) setName(result.name);
        if (!email && result.email) setEmail(result.email);
        setAuthProvider((prev) => (prev === 'otp' || isLinkingAfterAgreement ? 'google+otp' : 'google'));
        if (!isLinkingAfterAgreement) {
          proceedAfterAuth();
        }
      } else {
        setShowGoogleFallbackForm(true);
      }
    } catch (err: any) {
      if (err?.message === 'GOOGLE_OAUTH_FALLBACK') {
        setShowGoogleFallbackForm(true);
      } else {
        setAuthError(err?.message || 'Google Sign-In could not be completed.');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleConfirmGoogleConnect = (isLinkingAfterAgreement = false) => {
    const cleanEmail = googleFallbackEmail.trim();
    const cleanName = googleFallbackName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid Google email address.');
      return;
    }
    const derivedName =
      cleanName ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    setGoogleEmail(cleanEmail);
    if (!name) setName(derivedName);
    if (!email) setEmail(cleanEmail);
    setAuthProvider((prev) => (prev === 'otp' || prev === 'google+otp' ? 'google+otp' : 'google'));
    setShowGoogleFallbackForm(false);
    setAuthError(null);

    if (!isLinkingAfterAgreement) {
      proceedAfterAuth();
    }
  };

  // OTP Send & Verify
  const handleSendOtp = async () => {
    setAuthError(null);
    setIsOtpSending(true);
    try {
      const session = await sendRealtimeOtp(otpTarget, otpChannel);
      setOtpSessionId(session.sessionId);
      setOtpCountdown(30);
      setOtpCode('');
      if (session.demoOtp) {
        setDemoOtpToast(session.demoOtp);
      } else {
        setDemoOtpToast(null);
      }
      if (otpChannel === 'phone' && !phone) setPhone(otpTarget.trim());
      if (otpChannel === 'email' && !email) setEmail(otpTarget.trim());
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to send OTP.');
    } finally {
      setIsOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpSessionId) {
      setAuthError('Please request an OTP first.');
      return;
    }
    setAuthError(null);
    setIsOtpVerifying(true);
    try {
      const res = await verifyRealtimeOtp(otpSessionId, otpCode);
      if (res.verified) {
        if (otpChannel === 'phone') setPhone(otpTarget.trim());
        if (otpChannel === 'email') setEmail(otpTarget.trim());
        setAuthProvider((prev) => (prev === 'google' ? 'google+otp' : 'otp'));
        setDemoOtpToast(null);
        proceedAfterAuth();
      }
    } catch (err: any) {
      setAuthError(err?.message || 'OTP verification failed.');
    } finally {
      setIsOtpVerifying(false);
    }
  };

  // Terms Acceptance
  const handleAcceptTerms = () => {
    const now = new Date().toISOString();
    setTermsAccepted(true);
    setTermsAcceptedAt(now);
    setShowTermsModal(false);
    setStage('college_details');
    updateUserProfile({ termsAccepted: true, termsAcceptedAt: now });
  };

  const availableCities = CITIES_BY_STATE[selectedState] || [];

  const handleSelectState = (st: string) => {
    setSelectedState(st);
    const cities = CITIES_BY_STATE[st] || [];
    setSelectedCity(cities[0] || '');
    setShowStatePicker(false);
  };

  const handleSelectCity = (ct: string) => {
    setSelectedCity(ct);
    setShowCityPicker(false);
  };

  const availableUniversities = UNIVERSITIES_LIST.filter((u) => {
    if (!univSearch) return true;
    return (
      u.name.toLowerCase().includes(univSearch.toLowerCase()) ||
      u.shortName.toLowerCase().includes(univSearch.toLowerCase())
    );
  });

  const handleSelectUniversity = (univ: UniversityItem) => {
    setSelectedUniversity(univ.name);
    setShowUnivPicker(false);
  };

  const handleFrontUpload = (e: any) => {
    const file = e.target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setIdCardFront(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleBackUpload = (e: any) => {
    const file = e.target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setIdCardBack(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitProfile = () => {
    setFormError(null);
    if (!termsAccepted) {
      setShowTermsModal(true);
      return;
    }
    if (!effectiveName.trim()) {
      setFormError('Please enter your full legal name for Black Book stamping.');
      return;
    }
    if (!selectedCollege.trim() || !collegeAddress.trim()) {
      setFormError('Please locate or search your college so the full campus address is fetched.');
      return;
    }
    if (!rollNumber.trim()) {
      setFormError('Please enter your Seat Number / Roll Number.');
      return;
    }

    registerUser({
      name: effectiveName.trim(),
      email: effectiveEmail.trim() || effectiveGoogleEmail.trim() || 'student@college.edu',
      phone: effectivePhone.trim() || (otpChannel === 'phone' ? otpTarget.trim() : ''),
      state: selectedState,
      city: selectedCity,
      pincode: pincode.trim() || '400019',
      college: selectedCollege.trim(),
      collegeAddress: collegeAddress.trim(),
      university: selectedUniversity.trim() || 'University Affiliated',
      rollNumber: rollNumber.trim(),
      seatNumber: rollNumber.trim(),
      year,
      semester,
      authProvider: effectiveAuthProvider || 'otp',
      googleEmail: effectiveGoogleEmail || undefined,
      googleAvatar: effectiveGoogleAvatar,
      termsAccepted: true,
      termsAcceptedAt: termsAcceptedAt || new Date().toISOString(),
      idCardFront,
      idCardBack,
      isRegistered: true,
    });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Hidden file inputs for web */}
      {Platform.OS === 'web' && (
        <>
          <input
            type="file"
            ref={frontInputRef as any}
            style={{ display: 'none' }}
            accept="image/*,.pdf"
            onChange={handleFrontUpload}
          />
          <input
            type="file"
            ref={backInputRef as any}
            style={{ display: 'none' }}
            accept="image/*,.pdf"
            onChange={handleBackUpload}
          />
        </>
      )}

      {/* Header Banner */}
      <View style={styles.banner}>
        <View style={styles.logoBadge}>
          <BookOpen size={24} color={COLORS.white} strokeWidth={2.4} />
        </View>
        <Text style={styles.bannerTitle}>PRINT BIZZ</Text>
        <Text style={styles.bannerSub}>
          {stage === 'auth'
            ? 'Sign In with Google or Real-Time OTP'
            : 'Locate Your College & Verify Academic Details'}
        </Text>

        {/* Step Progress Indicator */}
        <View style={styles.progressPillsRow}>
          <View style={[styles.progressPill, stage === 'auth' ? styles.progressPillActive : styles.progressPillDone]}>
            <Text style={[styles.progressPillText, (stage === 'auth' || stage === 'college_details') && styles.progressPillTextLight]}>
              1. Sign In
            </Text>
          </View>
          <View style={[styles.progressPill, termsAccepted ? styles.progressPillDone : styles.progressPillIdle]}>
            <Text style={[styles.progressPillText, termsAccepted && styles.progressPillTextLight]}>
              2. Terms
            </Text>
          </View>
          <View style={[styles.progressPill, stage === 'college_details' ? styles.progressPillActive : styles.progressPillIdle]}>
            <Text style={[styles.progressPillText, stage === 'college_details' && styles.progressPillTextLight]}>
              3. College & Details
            </Text>
          </View>
        </View>
      </View>

      {/* ==================== STAGE 1: GOOGLE AUTH & REALTIME OTP ==================== */}
      {stage === 'auth' && (
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Choose Your Sign-In Method</Text>

          {/* Auth Mode Switcher */}
          <View style={styles.authModeTabs}>
            <TouchableOpacity
              style={[styles.authModeTab, authTab === 'google' && styles.authModeTabActive]}
              onPress={() => {
                setAuthTab('google');
                setAuthError(null);
              }}
            >
              <Text style={[styles.authModeTabText, authTab === 'google' && styles.authModeTabTextActive]}>
                Google Sign-In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.authModeTab, authTab === 'otp' && styles.authModeTabActive]}
              onPress={() => {
                setAuthTab('otp');
                setAuthError(null);
              }}
            >
              <Text style={[styles.authModeTabText, authTab === 'otp' && styles.authModeTabTextActive]}>
                OTP Login (SMS / Email)
              </Text>
            </TouchableOpacity>
          </View>

          {authError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{authError}</Text>
            </View>
          )}

          {/* TAB 1: GOOGLE AUTH */}
          {authTab === 'google' && (
            <View style={styles.authSectionBody}>
              <Text style={styles.authHelperText}>
                Sign in instantly with your Google account to sync your name, email, and campus delivery orders.
              </Text>

              <TouchableOpacity
                style={styles.googleSignInBtn}
                onPress={() => handleGoogleAuthPress(false)}
                disabled={isGoogleLoading}
                activeOpacity={0.85}
              >
                {isGoogleLoading ? (
                  <ActivityIndicator size="small" color={COLORS.navy} />
                ) : (
                  <>
                    <View style={styles.googleBadgeG}>
                      <Text style={styles.googleBadgeGText}>G</Text>
                    </View>
                    <Text style={styles.googleSignInBtnText}>Continue with Google</Text>
                    <ArrowRight size={16} color={COLORS.navy} />
                  </>
                )}
              </TouchableOpacity>

              {showGoogleFallbackForm && (
                <View style={styles.googleConnectBox}>
                  <Text style={styles.googleConnectTitle}>Verify Google Account</Text>
                  <Text style={styles.googleConnectSub}>
                    Enter your Google email to connect your profile in real time.
                  </Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={15} color={COLORS.mutedText} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="yourname@gmail.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={googleFallbackEmail}
                      onChangeText={setGoogleFallbackEmail}
                    />
                  </View>
                  <View style={[styles.inputWrapper, { marginTop: 8 }]}>
                    <User size={15} color={COLORS.mutedText} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Display Name (optional)"
                      value={googleFallbackName}
                      onChangeText={setGoogleFallbackName}
                    />
                  </View>
                  <TouchableOpacity
                    style={[styles.submitBtn, { marginTop: 12 }]}
                    onPress={() => handleConfirmGoogleConnect(false)}
                  >
                    <Text style={styles.submitBtnText}>Verify & Continue to Terms</Text>
                    <ArrowRight size={16} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* TAB 2: REALTIME OTP LOGIN */}
          {authTab === 'otp' && (
            <View style={styles.authSectionBody}>
              <View style={styles.channelToggleRow}>
                <TouchableOpacity
                  style={[styles.channelPill, otpChannel === 'phone' && styles.channelPillActive]}
                  onPress={() => {
                    setOtpChannel('phone');
                    setOtpSessionId(null);
                    setOtpCode('');
                    setDemoOtpToast(null);
                    setAuthError(null);
                  }}
                >
                  <Phone size={13} color={otpChannel === 'phone' ? COLORS.white : COLORS.navy} />
                  <Text style={[styles.channelPillText, otpChannel === 'phone' && styles.channelPillTextActive]}>
                    Mobile Number OTP
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.channelPill, otpChannel === 'email' && styles.channelPillActive]}
                  onPress={() => {
                    setOtpChannel('email');
                    setOtpSessionId(null);
                    setOtpCode('');
                    setDemoOtpToast(null);
                    setAuthError(null);
                  }}
                >
                  <Mail size={13} color={otpChannel === 'email' ? COLORS.white : COLORS.navy} />
                  <Text style={[styles.channelPillText, otpChannel === 'email' && styles.channelPillTextActive]}>
                    Email OTP
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  {otpChannel === 'phone' ? '10-Digit Mobile Number' : 'Email Address'}
                </Text>
                <View style={styles.otpSendRow}>
                  <View style={[styles.inputWrapper, { flex: 1 }]}>
                    {otpChannel === 'phone' ? (
                      <Phone size={15} color={COLORS.mutedText} />
                    ) : (
                      <Mail size={15} color={COLORS.mutedText} />
                    )}
                    <TextInput
                      style={styles.textInput}
                      placeholder={otpChannel === 'phone' ? '+91 98765 43210' : 'student@college.ac.in'}
                      keyboardType={otpChannel === 'phone' ? 'phone-pad' : 'email-address'}
                      autoCapitalize="none"
                      value={otpTarget}
                      onChangeText={setOtpTarget}
                    />
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.sendOtpBtn,
                      (isOtpSending || otpCountdown > 0) && styles.sendOtpBtnDisabled,
                    ]}
                    onPress={handleSendOtp}
                    disabled={isOtpSending || otpCountdown > 0}
                  >
                    {isOtpSending ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Text style={styles.sendOtpBtnText}>
                        {otpCountdown > 0 ? `Resend (${otpCountdown}s)` : otpSessionId ? 'Resend OTP' : 'Send OTP'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {demoOtpToast && (
                <View style={styles.otpToastBanner}>
                  <Sparkles size={14} color="#15803D" />
                  <Text style={styles.otpToastText}>
                    Real-Time Verification Code Sent: <Text style={{ fontWeight: '900' }}>{demoOtpToast}</Text>
                  </Text>
                </View>
              )}

              {otpSessionId && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Enter 6-Digit OTP</Text>
                  <View style={styles.inputWrapper}>
                    <ShieldCheck size={16} color={COLORS.navy} />
                    <TextInput
                      style={[styles.textInput, { letterSpacing: 6, fontWeight: '800', fontSize: 16 }]}
                      placeholder="••••••"
                      keyboardType="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChangeText={setOtpCode}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.submitBtn, { marginTop: 14 }]}
                    onPress={handleVerifyOtp}
                    disabled={isOtpVerifying}
                  >
                    {isOtpVerifying ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Text style={styles.submitBtnText}>Verify OTP & Review Terms</Text>
                        <ArrowRight size={17} color={COLORS.white} />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Terms Link */}
          <TouchableOpacity
            style={styles.termsPreviewLink}
            onPress={() => setShowTermsModal(true)}
          >
            <FileText size={13} color={COLORS.oceanBlue} />
            <Text style={styles.termsPreviewLinkText}>
              View Terms & Conditions and Student Agreement
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ==================== STAGE 3: AFTER AGREEMENT — ADD GOOGLE + LOCATE COLLEGE + STUDENT DETAILS ==================== */}
      {stage === 'college_details' && (
        <View style={styles.card}>
          {/* Agreement Verified Badge + Google Account Link */}
          <View style={styles.agreementSummaryBar}>
            <View style={styles.agreementBadge}>
              <CheckCircle2 size={14} color={COLORS.success} />
              <Text style={styles.agreementBadgeText}>Terms Accepted</Text>
            </View>
            <TouchableOpacity onPress={() => setStage('auth')}>
              <Text style={styles.switchAuthText}>Switch Sign-In</Text>
            </TouchableOpacity>
          </View>

          {/* Add / Connected Google Account Card */}
          <View style={styles.googleAccountPanel}>
            {effectiveGoogleEmail ? (
              <View style={styles.googleConnectedRow}>
                <View style={styles.googleBadgeG}>
                  <Text style={styles.googleBadgeGText}>G</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.googleConnectedTitle}>Google Account Connected</Text>
                  <Text style={styles.googleConnectedEmail}>{effectiveGoogleEmail}</Text>
                </View>
                <CheckCircle2 size={18} color={COLORS.success} />
              </View>
            ) : (
              <View>
                <View style={styles.googleConnectedRow}>
                  <View style={styles.googleBadgeG}>
                    <Text style={styles.googleBadgeGText}>G</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.googleConnectedTitle}>Add Google Account (Recommended)</Text>
                    <Text style={styles.googleConnectedEmail}>
                      Link your Google account for instant order receipts & backups
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.addGoogleSmallBtn}
                    onPress={() => handleGoogleAuthPress(true)}
                  >
                    <Text style={styles.addGoogleSmallBtnText}>Add Google</Text>
                  </TouchableOpacity>
                </View>

                {showGoogleFallbackForm && (
                  <View style={[styles.googleConnectBox, { marginTop: 10 }]}>
                    <View style={styles.inputWrapper}>
                      <Mail size={15} color={COLORS.mutedText} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="yourname@gmail.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={googleFallbackEmail}
                        onChangeText={setGoogleFallbackEmail}
                      />
                    </View>
                    <TouchableOpacity
                      style={[styles.saveGoogleInlineBtn, { marginTop: 8 }]}
                      onPress={() => handleConfirmGoogleConnect(true)}
                    >
                      <Text style={styles.saveGoogleInlineBtnText}>Link Google Account</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* SECTION 1: LOCATE COLLEGE ON INTERACTIVE MAP (IN-MAP SEARCH & PIN) */}
          <Text style={[styles.sectionHeading, { marginTop: 18 }]}>
            1. Locate & Search Your College on Map
          </Text>

          <GoogleMapCollegePicker
            onSelectLocation={handleMapLocationPicked}
            initialCollegeName={selectedCollege}
          />

          {/* Auto-Fetched Complete Campus Address Card */}
          <View style={styles.autoFetchedCard}>
            <View style={styles.autoFetchedHeader}>
              <MapPin size={15} color={COLORS.oceanBlue} />
              <Text style={styles.autoFetchedTitle}>Auto-Fetched College & Full Address</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Selected College Name</Text>
              <View style={styles.inputWrapper}>
                <Building size={15} color={COLORS.mutedText} />
                <TextInput
                  style={styles.textInput}
                  placeholder="Select from search or GPS above"
                  value={selectedCollege}
                  onChangeText={setSelectedCollege}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Complete College Address (Auto-Fetched)</Text>
              <TextInput
                style={styles.multilineAddressInput}
                placeholder="Street, Campus Area, City, State, PIN Code"
                value={collegeAddress}
                onChangeText={setCollegeAddress}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* State, City, PIN Code */}
            <View style={styles.rowInputs}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>State</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  onPress={() => {
                    setShowStatePicker(!showStatePicker);
                    setShowCityPicker(false);
                    setShowUnivPicker(false);
                  }}
                >
                  <Text style={styles.dropdownBtnText} numberOfLines={1}>{selectedState}</Text>
                </TouchableOpacity>

                {showStatePicker && (
                  <View style={styles.pickerBox}>
                    <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                      {INDIAN_STATES.map((st) => (
                        <TouchableOpacity
                          key={st}
                          style={[styles.pickerItem, selectedState === st && styles.pickerItemActive]}
                          onPress={() => handleSelectState(st)}
                        >
                          <Text style={styles.pickerItemText}>{st}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>City</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  onPress={() => {
                    setShowCityPicker(!showCityPicker);
                    setShowStatePicker(false);
                    setShowUnivPicker(false);
                  }}
                >
                  <Text style={styles.dropdownBtnText} numberOfLines={1}>{selectedCity || 'City'}</Text>
                </TouchableOpacity>

                {showCityPicker && (
                  <View style={styles.pickerBox}>
                    <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                      {availableCities.map((ct) => (
                        <TouchableOpacity
                          key={ct}
                          style={[styles.pickerItem, selectedCity === ct && styles.pickerItemActive]}
                          onPress={() => handleSelectCity(ct)}
                        >
                          <Text style={styles.pickerItemText}>{ct}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={[styles.inputGroup, { width: 100 }]}>
                <Text style={styles.inputLabel}>PIN Code</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="400019"
                    keyboardType="numeric"
                    maxLength={6}
                    value={pincode}
                    onChangeText={setPincode}
                  />
                </View>
              </View>
            </View>

            {/* Affiliated University */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Affiliated University</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => {
                  setShowUnivPicker(!showUnivPicker);
                  setShowStatePicker(false);
                  setShowCityPicker(false);
                }}
              >
                <Text style={styles.dropdownBtnText} numberOfLines={1}>
                  {selectedUniversity || 'Select Affiliated University'}
                </Text>
                <GraduationCap size={16} color={COLORS.navy} />
              </TouchableOpacity>

              {showUnivPicker && (
                <View style={styles.pickerBox}>
                  <TextInput
                    style={styles.pickerSearchInput}
                    placeholder="Search university..."
                    value={univSearch}
                    onChangeText={setUnivSearch}
                  />
                  <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
                    {availableUniversities.map((u) => (
                      <TouchableOpacity
                        key={u.id}
                        style={[styles.pickerItem, selectedUniversity === u.name && styles.pickerItemActive]}
                        onPress={() => handleSelectUniversity(u)}
                      >
                        <Text style={styles.pickerItemText}>{u.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          </View>

          {/* SECTION 2: STUDENT DETAILS (NAME, SEAT NUMBER, YEAR, SEMESTER) */}
          <Text style={[styles.sectionHeading, { marginTop: 22 }]}>
            2. Student Details (Name, Seat No., Year & Semester)
          </Text>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Full Legal Name (For Book Stamping)</Text>
              <View style={styles.inputWrapper}>
                <User size={15} color={COLORS.mutedText} />
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter full name"
                  value={effectiveName}
                  onChangeText={setName}
                />
              </View>
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Seat Number / Roll No.</Text>
              <View style={styles.inputWrapper}>
                <IdCard size={15} color={COLORS.mutedText} />
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. S221080045"
                  value={rollNumber}
                  onChangeText={setRollNumber}
                />
              </View>
            </View>
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Email ID</Text>
              <View style={styles.inputWrapper}>
                <Mail size={15} color={COLORS.mutedText} />
                <TextInput
                  style={styles.textInput}
                  placeholder="student@college.ac.in"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={effectiveEmail}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Mobile Number</Text>
              <View style={styles.inputWrapper}>
                <Phone size={15} color={COLORS.mutedText} />
                <TextInput
                  style={styles.textInput}
                  placeholder="+91 98765 43210"
                  keyboardType="phone-pad"
                  value={effectivePhone}
                  onChangeText={setPhone}
                />
              </View>
            </View>
          </View>

          {/* Year Selection */}
          <View style={styles.inputGroup}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Calendar size={14} color={COLORS.navy} />
              <Text style={[styles.inputLabel, { marginBottom: 0 }]}>Current Academic Year</Text>
            </View>
            <View style={styles.chipGrid}>
              {YEAR_OPTIONS.map((yr) => {
                const active = year === yr;
                return (
                  <TouchableOpacity
                    key={yr}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setYear(yr)}
                  >
                    <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>
                      {yr}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Semester Selection */}
          <View style={styles.inputGroup}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Clock size={14} color={COLORS.navy} />
              <Text style={[styles.inputLabel, { marginBottom: 0 }]}>Current Semester</Text>
            </View>
            <View style={styles.chipGrid}>
              {SEMESTER_OPTIONS.map((sem) => {
                const active = semester === sem;
                return (
                  <TouchableOpacity
                    key={sem}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setSemester(sem)}
                  >
                    <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>
                      {sem}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* SECTION 3: OPTIONAL COLLEGE ID UPLOAD */}
          <Text style={[styles.sectionHeading, { marginTop: 18 }]}>
            3. College ID Card (Optional Verification)
          </Text>
          <View style={styles.idCardRow}>
            <View style={styles.idCardCol}>
              <Text style={styles.idCardLabel}>ID Card (Front)</Text>
              <TouchableOpacity
                style={[styles.idCardBox, idCardFront && styles.idCardBoxFilled]}
                onPress={() => {
                  if (Platform.OS === 'web') frontInputRef.current?.click();
                }}
              >
                {idCardFront ? (
                  <View style={styles.idCardPreviewWrap}>
                    <Image source={{ uri: idCardFront }} style={styles.idCardImage} resizeMode="cover" />
                    <View style={styles.idCardCheckBadge}>
                      <CheckCircle2 size={15} color={COLORS.success} />
                    </View>
                  </View>
                ) : (
                  <View style={styles.idCardPlaceholder}>
                    <UploadCloud size={22} color={COLORS.darkOrange} />
                    <Text style={styles.idCardPlaceholderText}>Upload Front</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.idCardCol}>
              <Text style={styles.idCardLabel}>ID Card (Back)</Text>
              <TouchableOpacity
                style={[styles.idCardBox, idCardBack && styles.idCardBoxFilled]}
                onPress={() => {
                  if (Platform.OS === 'web') backInputRef.current?.click();
                }}
              >
                {idCardBack ? (
                  <View style={styles.idCardPreviewWrap}>
                    <Image source={{ uri: idCardBack }} style={styles.idCardImage} resizeMode="cover" />
                    <View style={styles.idCardCheckBadge}>
                      <CheckCircle2 size={15} color={COLORS.success} />
                    </View>
                  </View>
                ) : (
                  <View style={styles.idCardPlaceholder}>
                    <UploadCloud size={22} color={COLORS.darkOrange} />
                    <Text style={styles.idCardPlaceholderText}>Upload Back</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {formError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          {/* Submit */}
          <TouchableOpacity
            style={styles.submitBtn}
            onPress={handleSubmitProfile}
            activeOpacity={0.85}
          >
            <Sparkles size={18} color={COLORS.white} />
            <Text style={styles.submitBtnText}>Save College & Launch Print Bizz</Text>
            <ArrowRight size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      )}

      {/* Terms & Conditions Modal */}
      <TermsModal
        visible={effectiveShowTerms}
        alreadyAccepted={termsAccepted}
        onAccept={handleAcceptTerms}
        onDecline={() => {
          setShowTermsModal(false);
          setTermsDismissed(true);
        }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    padding: SPACING.base,
    paddingBottom: 80,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  banner: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  bannerTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.navy,
    letterSpacing: 1.5,
  },
  bannerSub: {
    fontSize: 13,
    color: COLORS.secondaryText,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  progressPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  progressPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.12)',
  },
  progressPillIdle: {
    backgroundColor: '#EEEFE3',
  },
  progressPillActive: {
    backgroundColor: COLORS.darkOrange,
    borderColor: COLORS.darkOrange,
  },
  progressPillDone: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  progressPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  progressPillTextLight: {
    color: COLORS.white,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 22,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 4,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: SPACING.md,
  },
  authModeTabs: {
    flexDirection: 'row',
    backgroundColor: '#EEEFE3',
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
    marginBottom: SPACING.md,
  },
  authModeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  authModeTabActive: {
    backgroundColor: COLORS.navy,
  },
  authModeTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  authModeTabTextActive: {
    color: COLORS.white,
  },
  authSectionBody: {
    gap: 10,
  },
  authHelperText: {
    fontSize: 12.5,
    color: COLORS.secondaryText,
    lineHeight: 18,
  },
  googleSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(11, 31, 58, 0.16)',
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  googleBadgeG: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  googleBadgeGText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#EA4335',
  },
  googleSignInBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  googleConnectBox: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  googleConnectTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  googleConnectSub: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
    marginTop: 2,
    marginBottom: 10,
  },
  channelToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  channelPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    backgroundColor: '#FFFFFF',
  },
  channelPillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  channelPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  channelPillTextActive: {
    color: COLORS.white,
  },
  otpSendRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  sendOtpBtn: {
    backgroundColor: COLORS.darkOrange,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOtpBtnDisabled: {
    opacity: 0.65,
  },
  sendOtpBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  otpToastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  otpToastText: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  termsPreviewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(11, 31, 58, 0.08)',
  },
  termsPreviewLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.oceanBlue,
  },
  agreementSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  agreementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  agreementBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  switchAuthText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  googleAccountPanel: {
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
  },
  googleConnectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleConnectedTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.navy,
  },
  googleConnectedEmail: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 1,
  },
  addGoogleSmallBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  addGoogleSmallBtnText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '800',
  },
  saveGoogleInlineBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  saveGoogleInlineBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  gpsLocateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    marginBottom: 10,
  },
  gpsLocateBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  detectedLocationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 10,
  },
  detectedLocationText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy,
  },
  nearbyWrap: {
    marginBottom: 10,
  },
  nearbyTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginBottom: 6,
  },
  nearbyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEEFE3',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    maxWidth: 240,
  },
  nearbyChipActive: {
    backgroundColor: COLORS.darkOrange,
  },
  nearbyChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy,
  },
  nearbyChipTextActive: {
    color: COLORS.white,
  },
  autoFetchedCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginTop: 4,
  },
  autoFetchedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  autoFetchedTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.oceanBlue,
  },
  multilineAddressInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: COLORS.primaryText,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  inputGroup: {
    marginBottom: SPACING.sm + 2,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 44,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.primaryText,
    fontWeight: '500',
  },
  rowInputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 44,
  },
  dropdownBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.navy,
    flex: 1,
  },
  pickerBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    borderRadius: 8,
    marginTop: 6,
    overflow: 'hidden',
    zIndex: 100,
  },
  pickerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  pickerHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy,
  },
  pickerCloseText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  pickerSearchInput: {
    backgroundColor: '#FAFAEE',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    color: COLORS.navy,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerItemActive: {
    backgroundColor: 'rgba(236, 94, 39, 0.08)',
  },
  pickerItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryText,
  },
  pickerItemTextActive: {
    color: COLORS.darkOrange,
    fontWeight: '700',
  },
  pickerItemSub: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  sourceBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sourceBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.oceanBlue,
  },
  useCustomCollegeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#FFF5F0',
  },
  useCustomCollegeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: '#EEEFE3',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
  },
  choiceChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  choiceChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy,
  },
  choiceChipTextActive: {
    color: COLORS.white,
  },
  idCardRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: SPACING.md,
  },
  idCardCol: {
    flex: 1,
  },
  idCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 5,
  },
  idCardBox: {
    height: 100,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(11, 31, 58, 0.18)',
    borderRadius: 8,
    backgroundColor: '#FAFAEE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  idCardBoxFilled: {
    borderStyle: 'solid',
    borderColor: COLORS.success,
  },
  idCardPlaceholder: {
    alignItems: 'center',
    gap: 5,
  },
  idCardPlaceholderText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  idCardPreviewWrap: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  idCardImage: {
    width: '100%',
    height: '100%',
  },
  idCardCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 2,
  },
  errorBanner: {
    backgroundColor: '#FFDAD6',
    borderWidth: 1,
    borderColor: '#BA1A1A',
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: 10,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#93000A',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    marginTop: 4,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
});
