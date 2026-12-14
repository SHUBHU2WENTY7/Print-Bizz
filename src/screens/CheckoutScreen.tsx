import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';
import { EditBlackBookModal } from '../components/EditBlackBookModal';
import { HOME_DELIVERY_EXTRA_CHARGE } from '../services/pricingService';
import { CartItem, Order } from '../types';
import {
  ShieldCheck,
  Plus,
  ArrowRight,
  Edit3,
  User,
  BookOpen,
  Home,
  Building2,
  Clock,
  Lock,
  AlertCircle,
} from 'lucide-react-native';

export const CheckoutScreen: React.FC = () => {
  const {
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    addAddress,
    cart,
    setPendingCheckout,
    navigateTo,
    updateCartItemCustomization,
    userProfile,
  } = useAppStore();

  const homeAddresses = addresses.filter((a) => a.label.toLowerCase().includes('home'));
  const campusAddresses = addresses.filter((a) => !a.label.toLowerCase().includes('home'));
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || addresses[0];

  const [deliveryType, setDeliveryType] = useState<'campus' | 'home'>(
    selectedAddress?.label?.toLowerCase().includes('home') ? 'home' : 'campus'
  );
  const [deliverySpeed, setDeliverySpeed] = useState<'standard' | 'express'>('standard');
  const [paymentMode, setPaymentMode] = useState<'upi' | 'all'>('all');
  const [paymentMethod, setPaymentMethod] = useState<Order['paymentMethod']>('Razorpay');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [isProceeding, setIsProceeding] = useState(false);
  const [showAddAddressForm, setShowAddAddressForm] = useState(false);
  const [editingCheckoutItem, setEditingCheckoutItem] = useState<CartItem | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // New Address Form State
  const [newLabel, setNewLabel] = useState('College');
  const [newName, setNewName] = useState(userProfile.name || '');
  const [newPhone, setNewPhone] = useState(userProfile.phone || '');
  const [newLine1, setNewLine1] = useState('');
  const [newArea, setNewArea] = useState('');
  const [newCity, setNewCity] = useState(userProfile.city || 'Mumbai');
  const [newPincode, setNewPincode] = useState(userProfile.pincode || '');

  const displayedAddresses = deliveryType === 'home' ? homeAddresses : campusAddresses;
  const activeSelectedInMode = displayedAddresses.find((a) => a.id === selectedAddressId);
  const hasValidHomeAddress = deliveryType !== 'home' || Boolean(activeSelectedInMode);

  let subtotal = 0;
  let taxGst = 0;
  cart.forEach((i) => {
    subtotal += i.pricing.subtotal;
    taxGst += i.pricing.gstTax;
  });

  const baseDeliveryFee = deliverySpeed === 'express' ? 99 : subtotal >= 699 ? 0 : 49;
  const homeDeliveryCharge = deliveryType === 'home' ? HOME_DELIVERY_EXTRA_CHARGE : 0;
  const totalDeliveryFee = baseDeliveryFee + homeDeliveryCharge;
  const grandTotal = subtotal + totalDeliveryFee + taxGst;

  const handleSelectDeliveryType = (type: 'campus' | 'home') => {
    setDeliveryType(type);
    setCheckoutError(null);
    if (type === 'home') {
      if (homeAddresses.length > 0) {
        setSelectedAddressId(homeAddresses[0].id);
        setShowAddAddressForm(false);
      } else {
        setNewLabel('Home');
        setShowAddAddressForm(true);
      }
    } else {
      if (campusAddresses.length > 0) {
        setSelectedAddressId(campusAddresses[0].id);
        setShowAddAddressForm(false);
      } else {
        setNewLabel('College');
      }
    }
  };

  const handleSaveAddress = () => {
    if (!newName.trim() || !newPhone.trim() || !newLine1.trim() || !newPincode.trim()) {
      setCheckoutError('Please fill in recipient name, phone, flat/house address, and PIN code.');
      return;
    }
    const finalLabel = deliveryType === 'home' ? 'Home' : newLabel;
    addAddress({
      label: finalLabel,
      recipientName: newName.trim(),
      phone: newPhone.trim(),
      line1: newLine1.trim(),
      area: newArea.trim(),
      city: newCity.trim() || 'Mumbai',
      pincode: newPincode.trim(),
      isDefault: false,
    });
    setCheckoutError(null);
    setNewLine1('');
    setNewArea('');
    setNewPincode('');
    setShowAddAddressForm(false);
  };

  const handleProceedToRazorpay = () => {
    setCheckoutError(null);
    if (cart.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }
    if (deliveryType === 'home' && !hasValidHomeAddress) {
      setNewLabel('Home');
      setShowAddAddressForm(true);
      setCheckoutError('Please add and select your Home Address before proceeding with Home Delivery.');
      return;
    }

    setIsProceeding(true);
    setPendingCheckout({
      paymentMethod,
      paymentMode,
      deliveryType,
      deliverySpeed,
      deliveryInstructions,
      subtotal,
      baseDeliveryFee,
      homeDeliveryCharge,
      deliveryFee: totalDeliveryFee,
      gstTax: taxGst,
      grandTotal,
    });
    setIsProceeding(false);
    navigateTo('razorpay_payment');
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.contentWrap}>
        <Text style={styles.pageHeading}>Secure Checkout</Text>

        <View style={styles.checkoutLayout}>
          {/* LEFT: Checkout Steps */}
          <View style={styles.stepsCol}>
            {/* ORDER ITEMS REVIEW & EDIT CARD */}
            <View style={styles.checkoutCard}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.stepNumBadge, { backgroundColor: COLORS.darkOrange }]}>
                  <BookOpen size={14} color={COLORS.white} />
                </View>
                <Text style={styles.cardHeaderTitle}>Items in Your Order ({cart.length})</Text>
                <Text style={styles.editHintBadge}>Tap item to edit name or details</Text>
              </View>

              <View style={styles.orderItemsList}>
                {cart.map((item) => (
                  <View key={item.id} style={styles.checkoutItemRow}>
                    <View style={styles.itemMetaLeft}>
                      <Text style={styles.checkoutItemName}>{item.product.name}</Text>

                      <TouchableOpacity
                        style={styles.candidateNameBadge}
                        onPress={() => setEditingCheckoutItem(item)}
                        activeOpacity={0.8}
                      >
                        <User size={12} color={COLORS.navy} />
                        <Text style={styles.candidateNameText}>
                          Student: {item.customization.cover.studentName || 'Add Name'}
                        </Text>
                        <Text style={styles.inlineEditBtnText}>Edit Name ✏️</Text>
                      </TouchableOpacity>

                      <Text style={styles.checkoutItemSub} numberOfLines={1}>
                        &ldquo;{item.customization.cover.projectTitle}&rdquo; • {item.customization.paperGSM} • {item.customization.cover.embossingFoil}
                      </Text>
                      <Text style={styles.checkoutItemCollege} numberOfLines={1}>
                        {item.customization.cover.collegeName}
                      </Text>
                    </View>

                    <View style={styles.itemMetaRight}>
                      <TouchableOpacity
                        style={styles.quickEditBtn}
                        onPress={() => setEditingCheckoutItem(item)}
                        activeOpacity={0.8}
                      >
                        <Edit3 size={12} color={COLORS.navy} />
                        <Text style={styles.quickEditBtnText}>Edit</Text>
                      </TouchableOpacity>
                      <Text style={styles.checkoutItemQtyPrice}>
                        {item.customization.copies} {item.customization.copies === 1 ? 'copy' : 'copies'} • ₹{item.pricing.subtotal}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* STEP 1: DELIVERY MODE & ADDRESS */}
            <View style={styles.checkoutCard}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.stepNumBadge}>
                  <Text style={styles.stepNumText}>1</Text>
                </View>
                <Text style={styles.cardHeaderTitle}>Delivery Destination & Address</Text>
                <TouchableOpacity
                  style={styles.addAddressToggleBtn}
                  onPress={() => {
                    setNewLabel(deliveryType === 'home' ? 'Home' : 'College');
                    setShowAddAddressForm(!showAddAddressForm);
                  }}
                >
                  <Plus size={14} color={COLORS.navy} />
                  <Text style={styles.addAddressToggleText}>
                    {deliveryType === 'home' ? 'Add Home Address' : 'Add Address'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Campus vs Home Delivery Selector */}
              <View style={styles.deliveryTypeRow}>
                <TouchableOpacity
                  style={[styles.deliveryTypeCard, deliveryType === 'campus' && styles.deliveryTypeCardSelected]}
                  onPress={() => handleSelectDeliveryType('campus')}
                  activeOpacity={0.85}
                >
                  <View style={styles.deliveryTypeTop}>
                    <Building2 size={16} color={deliveryType === 'campus' ? COLORS.navy : COLORS.secondaryText} />
                    <Text style={[styles.deliveryTypeTitle, deliveryType === 'campus' && { color: COLORS.navy }]}>
                      College Campus
                    </Text>
                  </View>
                  <Text style={styles.deliveryTypeSub}>Standard rate ({subtotal >= 699 ? 'FREE' : '₹49'})</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.deliveryTypeCard, deliveryType === 'home' && styles.deliveryTypeCardSelected]}
                  onPress={() => handleSelectDeliveryType('home')}
                  activeOpacity={0.85}
                >
                  <View style={styles.deliveryTypeTop}>
                    <Home size={16} color={deliveryType === 'home' ? COLORS.darkOrange : COLORS.secondaryText} />
                    <Text style={[styles.deliveryTypeTitle, deliveryType === 'home' && { color: COLORS.navy }]}>
                      Home Delivery
                    </Text>
                  </View>
                  <Text style={[styles.deliveryTypeSub, { color: COLORS.darkOrange, fontWeight: '700' }]}>
                    +₹{HOME_DELIVERY_EXTRA_CHARGE} Extra Home Charge
                  </Text>
                </TouchableOpacity>
              </View>

              {deliveryType === 'home' && (
                <View style={styles.homeExtraNotice}>
                  <Home size={14} color={COLORS.darkOrange} />
                  <Text style={styles.homeExtraNoticeText}>
                    {homeAddresses.length === 0
                      ? `Home Delivery (+₹${HOME_DELIVERY_EXTRA_CHARGE} extra) requires a Home Address. Please add your home address below.`
                      : `Home Doorstep Delivery includes an extra courier charge of ₹${HOME_DELIVERY_EXTRA_CHARGE}.`}
                  </Text>
                </View>
              )}

              {/* Add Address Form Inline */}
              {showAddAddressForm && (
                <View style={styles.newAddressFormBox}>
                  <Text style={styles.formSectionTitle}>
                    {deliveryType === 'home' ? 'Add Home Delivery Address (Required)' : 'Add New Delivery Address'}
                  </Text>

                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                    {(deliveryType === 'home' ? ['Home'] : ['College', 'Hostel']).map((tag) => (
                      <TouchableOpacity
                        key={tag}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                          borderRadius: RADIUS.full,
                          borderWidth: 1,
                          borderColor: newLabel === tag ? COLORS.navy : COLORS.border,
                          backgroundColor: newLabel === tag ? COLORS.navy : COLORS.white,
                        }}
                        onPress={() => setNewLabel(tag)}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: newLabel === tag ? COLORS.white : COLORS.secondaryText,
                          }}
                        >
                          {tag} {tag === 'Home' ? `(+₹${HOME_DELIVERY_EXTRA_CHARGE})` : ''}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.formRow}>
                    <TextInput
                      style={[styles.formInput, { flex: 1 }]}
                      placeholder="Recipient Full Name"
                      value={newName}
                      onChangeText={setNewName}
                    />
                    <TextInput
                      style={[styles.formInput, { flex: 1 }]}
                      placeholder="Contact Phone Number"
                      value={newPhone}
                      onChangeText={setNewPhone}
                      keyboardType="phone-pad"
                    />
                  </View>
                  <TextInput
                    style={styles.formInput}
                    placeholder={
                      deliveryType === 'home'
                        ? 'House / Flat No., Building / Society Name'
                        : 'Department / Hostel Room, College Campus'
                    }
                    value={newLine1}
                    onChangeText={setNewLine1}
                  />
                  <View style={styles.formRow}>
                    <TextInput
                      style={[styles.formInput, { flex: 1 }]}
                      placeholder="Area / Street / Locality"
                      value={newArea}
                      onChangeText={setNewArea}
                    />
                    <TextInput
                      style={[styles.formInput, { flex: 1 }]}
                      placeholder="City"
                      value={newCity}
                      onChangeText={setNewCity}
                    />
                    <TextInput
                      style={[styles.formInput, { width: 100 }]}
                      placeholder="PIN Code"
                      value={newPincode}
                      onChangeText={setNewPincode}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.formActionsRow}>
                    {!(deliveryType === 'home' && homeAddresses.length === 0) && (
                      <TouchableOpacity
                        style={styles.cancelAddressBtn}
                        onPress={() => setShowAddAddressForm(false)}
                      >
                        <Text style={styles.cancelAddressBtnText}>Cancel</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.saveAddressBtn} onPress={handleSaveAddress}>
                      <Text style={styles.saveAddressBtnText}>
                        {deliveryType === 'home' ? 'Save Home Address' : 'Save Address'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Addresses List */}
              <View style={styles.addressesList}>
                {displayedAddresses.length === 0 ? (
                  <View style={styles.emptyAddressBanner}>
                    <Text style={styles.emptyAddressText}>
                      {deliveryType === 'home'
                        ? 'No Home Address saved yet. Use the form above to add your Home Address.'
                        : 'No College Campus address saved yet. Locate your college in Profile or add an address above.'}
                    </Text>
                  </View>
                ) : (
                  displayedAddresses.map((addr) => {
                    const isSelected = selectedAddressId === addr.id;
                    return (
                      <TouchableOpacity
                        key={addr.id}
                        style={[styles.addressItemCard, isSelected && styles.addressItemCardSelected]}
                        onPress={() => setSelectedAddressId(addr.id)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                          {isSelected && <View style={styles.radioInnerDot} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.addressLabelRow}>
                            <Text style={styles.addressRecipient}>{addr.recipientName}</Text>
                            <View style={styles.addressTag}>
                              <Text style={styles.addressTagText}>{addr.label}</Text>
                            </View>
                          </View>
                          <Text style={styles.addressText}>
                            {addr.line1}, {addr.area ? `${addr.area}, ` : ''}
                            {addr.city} - {addr.pincode}
                          </Text>
                          <Text style={styles.addressPhone}>Phone: {addr.phone}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              <TextInput
                style={styles.instructionsInput}
                placeholder="Optional: Gate pass instructions or delivery notes..."
                value={deliveryInstructions}
                onChangeText={setDeliveryInstructions}
              />
            </View>

            {/* STEP 2: DELIVERY SPEED */}
            <View style={styles.checkoutCard}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.stepNumBadge}>
                  <Text style={styles.stepNumText}>2</Text>
                </View>
                <Text style={styles.cardHeaderTitle}>Delivery Speed</Text>
              </View>

              <View style={styles.speedOptionsGrid}>
                <TouchableOpacity
                  style={[styles.speedCard, deliverySpeed === 'standard' && styles.speedCardSelected]}
                  onPress={() => setDeliverySpeed('standard')}
                  activeOpacity={0.8}
                >
                  <View style={styles.speedCardTop}>
                    <Text style={styles.speedName}>Standard Delivery</Text>
                    <Text style={styles.speedPrice}>{subtotal >= 699 ? 'FREE' : '₹49'}</Text>
                  </View>
                  <Text style={styles.speedDays}>Estimated: 3–5 business days</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.speedCard, deliverySpeed === 'express' && styles.speedCardSelected]}
                  onPress={() => setDeliverySpeed('express')}
                  activeOpacity={0.8}
                >
                  <View style={styles.speedCardTop}>
                    <Text style={styles.speedName}>Priority Express Courier</Text>
                    <Text style={styles.speedPrice}>₹99</Text>
                  </View>
                  <Text style={styles.speedDays}>Estimated: 1–2 business days</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* STEP 3: PAYMENT METHOD (RAZORPAY ALL MODES + UPI + COD COMING SOON) */}
            <View style={styles.checkoutCard}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.stepNumBadge}>
                  <Text style={styles.stepNumText}>3</Text>
                </View>
                <Text style={styles.cardHeaderTitle}>Payment Method (Razorpay Gateway)</Text>
              </View>

              <View style={styles.paymentMethodsList}>
                <TouchableOpacity
                  style={[
                    styles.paymentMethodCard,
                    paymentMode === 'all' && styles.paymentMethodCardSelected,
                  ]}
                  onPress={() => {
                    setPaymentMode('all');
                    setPaymentMethod('Razorpay');
                  }}
                  activeOpacity={0.85}
                >
                  <View style={[styles.radioCircle, paymentMode === 'all' && styles.radioCircleSelected]}>
                    {paymentMode === 'all' && <View style={styles.radioInnerDot} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentLabel}>
                      Razorpay All Modes (UPI, Credit/Debit Cards, NetBanking, Wallets)
                    </Text>
                    <Text style={styles.paymentNote}>
                      Pay securely via GPay, PhonePe, Visa/Mastercard/RuPay, NetBanking, or Wallets with server-verified signature
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.paymentMethodCard,
                    paymentMode === 'upi' && styles.paymentMethodCardSelected,
                  ]}
                  onPress={() => {
                    setPaymentMode('upi');
                    setPaymentMethod('UPI');
                  }}
                  activeOpacity={0.85}
                >
                  <View style={[styles.radioCircle, paymentMode === 'upi' && styles.radioCircleSelected]}>
                    {paymentMode === 'upi' && <View style={styles.radioInnerDot} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentLabel}>
                      Express UPI Only via Razorpay (GPay, PhonePe, Paytm, BHIM QR)
                    </Text>
                    <Text style={styles.paymentNote}>
                      Opens Razorpay directly in fast UPI QR & Intent mode
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Cash on Delivery — Disabled / Coming Soon */}
                <View style={styles.codComingSoonCard}>
                  <View style={styles.codDisabledRadio}>
                    <Lock size={11} color={COLORS.mutedText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.codTitleRow}>
                      <Text style={styles.codDisabledLabel}>Cash on Delivery</Text>
                      <View style={styles.comingSoonPill}>
                        <Clock size={10} color="#B45309" />
                        <Text style={styles.comingSoonPillText}>COMING SOON</Text>
                      </View>
                    </View>
                    <Text style={styles.codDisabledNote}>
                      Temporarily unavailable. Pay via Razorpay UPI to confirm your order.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* RIGHT: Order Summary Sidebar */}
          <View style={styles.sidebarCol}>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryHeading}>Payment Breakdown</Text>

              <View style={styles.summaryItemRow}>
                <Text style={styles.summaryKey}>
                  Items Subtotal ({cart.length} {cart.length === 1 ? 'item' : 'items'})
                </Text>
                <Text style={styles.summaryVal}>₹{subtotal}</Text>
              </View>

              <View style={styles.summaryItemRow}>
                <Text style={styles.summaryKey}>
                  {deliverySpeed === 'express' ? 'Express Courier Fee' : 'Standard Delivery Fee'}
                </Text>
                <Text style={styles.summaryVal}>
                  {baseDeliveryFee === 0 ? 'FREE' : `₹${baseDeliveryFee}`}
                </Text>
              </View>

              {homeDeliveryCharge > 0 && (
                <View style={styles.summaryItemRow}>
                  <Text style={[styles.summaryKey, { color: COLORS.darkOrange, fontWeight: '700' }]}>
                    Home Delivery Extra Charge
                  </Text>
                  <Text style={[styles.summaryVal, { color: COLORS.darkOrange, fontWeight: '800' }]}>
                    +₹{homeDeliveryCharge}
                  </Text>
                </View>
              )}

              <View style={styles.summaryItemRow}>
                <Text style={styles.summaryKey}>GST Tax (12%)</Text>
                <Text style={styles.summaryVal}>₹{taxGst}</Text>
              </View>

              <View style={styles.grandTotalRow}>
                <Text style={styles.grandTotalLabel}>Total Payable</Text>
                <Text style={styles.grandTotalAmount}>₹{grandTotal}</Text>
              </View>

              {checkoutError && (
                <View style={styles.errorBanner}>
                  <AlertCircle size={14} color="#93000A" />
                  <Text style={styles.errorBannerText}>{checkoutError}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.placeOrderBtn,
                  !hasValidHomeAddress && styles.placeOrderBtnDisabled,
                ]}
                onPress={handleProceedToRazorpay}
                disabled={isProceeding || !hasValidHomeAddress}
                activeOpacity={0.85}
              >
                {isProceeding ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <>
                    <Text style={styles.placeOrderBtnText}>
                      {hasValidHomeAddress
                        ? `Pay via Razorpay (${paymentMode === 'upi' ? 'UPI' : 'All Modes'}) • ₹${grandTotal}`
                        : 'Add Home Address to Continue'}
                    </Text>
                    <ArrowRight size={16} color={COLORS.white} />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.securitySealRow}>
                <ShieldCheck size={16} color={COLORS.success} />
                <Text style={styles.securitySealText}>Secured by Razorpay 256-Bit SSL</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Edit Black Book Details Modal on Checkout */}
      <EditBlackBookModal
        visible={Boolean(editingCheckoutItem)}
        item={editingCheckoutItem}
        onClose={() => setEditingCheckoutItem(null)}
        onSave={updateCartItemCustomization}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentWrap: {
    maxWidth: 1240,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.base,
    paddingBottom: 60,
  },
  pageHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: SPACING.lg,
    letterSpacing: -0.4,
  },
  checkoutLayout: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
  },
  stepsCol: {
    flex: 1.4,
    minWidth: 320,
    gap: SPACING.md,
  },
  checkoutCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    padding: SPACING.lg,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  stepNumBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  stepNumText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  cardHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    flex: 1,
  },
  addAddressToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addAddressToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy,
  },
  deliveryTypeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  deliveryTypeCard: {
    flex: 1,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: 'rgba(11, 31, 58, 0.12)',
    backgroundColor: '#FFFFFF',
  },
  deliveryTypeCardSelected: {
    borderColor: COLORS.navy,
    backgroundColor: '#F8FAFC',
  },
  deliveryTypeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  deliveryTypeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.secondaryText,
  },
  deliveryTypeSub: {
    fontSize: 11,
    color: COLORS.secondaryText,
  },
  homeExtraNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF5F0',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: RADIUS.sm,
    padding: 10,
    marginBottom: 12,
  },
  homeExtraNoticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#9A3412',
  },
  emptyAddressBanner: {
    padding: 12,
    backgroundColor: '#FAFAEE',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyAddressText: {
    fontSize: 12,
    color: COLORS.secondaryText,
  },
  newAddressFormBox: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  formSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  formRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  formInput: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    fontSize: 12,
  },
  formActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
    marginTop: 4,
  },
  cancelAddressBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelAddressBtnText: {
    fontSize: 12,
    color: COLORS.secondaryText,
  },
  saveAddressBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.xs,
  },
  saveAddressBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  addressesList: {
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  addressItemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addressItemCardSelected: {
    borderColor: COLORS.navy,
    backgroundColor: '#F8FAFC',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioCircleSelected: {
    borderColor: COLORS.navy,
  },
  radioInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.navy,
  },
  addressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressRecipient: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  addressTag: {
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  addressTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  addressText: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  addressPhone: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  instructionsInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    fontSize: 12,
    marginTop: SPACING.xs,
  },
  speedOptionsGrid: {
    gap: SPACING.sm,
  },
  speedCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  speedCardSelected: {
    borderColor: COLORS.navy,
    backgroundColor: '#F8FAFC',
  },
  speedCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  speedName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  speedPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  speedDays: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  paymentMethodsList: {
    gap: SPACING.sm,
  },
  paymentMethodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  paymentMethodCardSelected: {
    borderColor: COLORS.navy,
    backgroundColor: '#F8FAFC',
  },
  paymentLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  paymentNote: {
    fontSize: 11,
    color: COLORS.secondaryText,
  },
  codComingSoonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    opacity: 0.78,
  },
  codDisabledRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  codTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codDisabledLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.mutedText,
  },
  comingSoonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  comingSoonPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#B45309',
  },
  codDisabledNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  sidebarCol: {
    width: 340,
  },
  summaryBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    padding: SPACING.lg,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  summaryHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: SPACING.md,
    letterSpacing: -0.3,
  },
  summaryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  summaryKey: {
    fontSize: 12,
    color: COLORS.secondaryText,
  },
  summaryVal: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryText,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: SPACING.md,
    marginTop: SPACING.sm,
    borderTopWidth: 1.5,
    borderTopColor: COLORS.navy,
    marginBottom: SPACING.md,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  grandTotalAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.darkOrange,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFDAD6',
    borderWidth: 1,
    borderColor: '#BA1A1A',
    borderRadius: RADIUS.sm,
    padding: 9,
    marginBottom: SPACING.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#93000A',
  },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#072654',
    paddingVertical: 14,
    borderRadius: RADIUS.md,
  },
  placeOrderBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  placeOrderBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  securitySealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: SPACING.md,
  },
  securitySealText: {
    fontSize: 11,
    color: COLORS.secondaryText,
  },
  editHintBadge: {
    fontSize: 10,
    color: COLORS.secondaryText,
    fontStyle: 'italic',
  },
  orderItemsList: {
    gap: SPACING.sm,
  },
  checkoutItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceSubtle,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
  },
  itemMetaLeft: {
    flex: 1,
  },
  checkoutItemName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 4,
  },
  candidateNameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  candidateNameText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy,
  },
  inlineEditBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  checkoutItemSub: {
    fontSize: 11,
    color: COLORS.secondaryText,
  },
  checkoutItemCollege: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  itemMetaRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  quickEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    backgroundColor: COLORS.white,
  },
  quickEditBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy,
  },
  checkoutItemQtyPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
  },
});
