import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  Image,
  Animated,
  Easing,
  Platform 
} from 'react-native';
import { COLORS, RADIUS } from '../constants/theme';
import { BLACK_BOOK_PRODUCTS } from '../constants/products';
import { useAppStore } from '../store/useAppStore';
import { 
  BookOpen, 
  ChevronDown, 
  Heart, 
  Zap, 
  Award, 
  Sparkles, 
  ArrowRight, 
  MapPin,
  User,
  GraduationCap,
  Percent,
  Star,
  FileText,
  ShieldCheck,
  Clock
} from 'lucide-react-native';

export const HomeScreen: React.FC = () => {
  const { 
    navigateTo, 
    selectProduct, 
    userProfile, 
    wishlist,
    toggleWishlist 
  } = useAppStore();

  const [activeCategory, setActiveCategory] = useState<'blackbooks' | 'express' | 'thesis'>('blackbooks');

  // Smooth Marquee Animation setup
  const [marqueeAnim] = useState(() => new Animated.Value(0));

  const handleStartCustomizing = (productId?: string) => {
    selectProduct(productId || 'deluxe-black-book');
    navigateTo('customize');
  };

  const collegeDisplay = userProfile.college || (userProfile.city ? `${userProfile.city}, ${userProfile.state}` : 'Sign In & Locate College');
  const addressDisplay = userProfile.collegeAddress || 'Google / OTP login • Auto-fetch your college address';

  // Quick category services - Spiral removed, Express & Thesis marked COMING SOON
  const categories = [
    { id: 'blackbooks', name: 'BLACK BOOKS', badge: 'POPULAR', icon: BookOpen },
    { id: 'express', name: 'EXPRESS PRINT', badge: 'COMING SOON', icon: Zap },
    { id: 'thesis', name: 'THESIS & PhD', badge: 'COMING SOON', icon: GraduationCap },
  ];

  // Quick deal tiles with Premium Plastic Covered Delivery & Luxury features
  const dealTiles = [
    { id: 'deal1', title: 'Plastic Covered Pack', subtitle: 'Premium Safe Delivery', tag: 'WEATHERPROOF 🛡️', icon: ShieldCheck, color: '#06B6D4' },
    { id: 'deal2', title: '24K Gold Stamping', subtitle: 'Heated Metallic Foil', tag: 'LUXURY FOIL ✨', icon: Sparkles, color: '#D97706' },
    { id: 'deal3', title: 'Free Campus Delivery', subtitle: 'Above ₹699 Orders', tag: 'SAVE ₹49', icon: Award, color: '#2563EB' },
    { id: 'deal4', title: 'Multi-Layer Bubble Wrap', subtitle: 'Shock & Tamper Proof', tag: '100% SECURE 📦', icon: Zap, color: '#059669' },
    { id: 'deal5', title: 'Flat ₹100 OFF', subtitle: 'On 3+ Viva Copies', tag: 'BESTSELLER 🔥', icon: Percent, color: '#EA580C' },
    { id: 'deal6', title: 'Brass Corner Guards', subtitle: 'Edge Protection', tag: 'DELUXE FINISH 💎', icon: Award, color: '#7C3AED' },
    { id: 'deal7', title: 'Butter Paper Separator', subtitle: 'Viva Certificates', tag: 'FREE INCLUDED', icon: FileText, color: '#10B981' },
    { id: 'deal8', title: '100 GSM Royal Bond', subtitle: 'Acid-Free Heavy Paper', tag: 'ARCHIVAL GRADE', icon: BookOpen, color: '#E11D48' },
  ];

  // Seamless marquee array (duplicate for continuous smooth infinite loop)
  const marqueeTiles = [...dealTiles, ...dealTiles];

  useEffect(() => {
    // 8 items * (152 width + 10 gap) = 1296px
    const singleSetWidth = 8 * 162;
    marqueeAnim.setValue(0);
    const anim = Animated.loop(
      Animated.timing(marqueeAnim, {
        toValue: -singleSetWidth,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    anim.start();
    return () => anim.stop();
  }, [marqueeAnim]);

  // Only Premium Executive Delux Black Book is featured
  const displayedProducts = BLACK_BOOK_PRODUCTS;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap} showsVerticalScrollIndicator={false}>
      {/* ================= 1. SWIGGY STYLE LOCATION & PROFILE HEADER ================= */}
      <View style={styles.topHeader}>
        <TouchableOpacity 
          style={styles.locationBlock} 
          onPress={() => navigateTo('auth_onboarding')}
          activeOpacity={0.7}
        >
          <View style={styles.locationTitleRow}>
            <MapPin size={18} color={COLORS.navy} />
            <Text style={styles.locationTitleText} numberOfLines={1}>
              {collegeDisplay}
            </Text>
            <ChevronDown size={16} color={COLORS.navy} />
          </View>
          <Text style={styles.locationSubText} numberOfLines={1}>
            {addressDisplay}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.profileAvatarBtn} 
          onPress={() => navigateTo(userProfile.isRegistered ? 'profile' : 'auth_onboarding')}
          activeOpacity={0.8}
        >
          {userProfile.isRegistered ? (
            <View style={styles.avatarCircleRegistered}>
              <Text style={styles.avatarInitials}>
                {userProfile.name ? userProfile.name.charAt(0).toUpperCase() : 'U'}
              </Text>
            </View>
          ) : (
            <View style={styles.avatarCircleGuest}>
              <User size={18} color={COLORS.navy} />
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* ================= 2. CATEGORY / SERVICE CARDS ================= */}
      <View style={styles.categoryRow}>
        {categories.map((cat) => {
          const IconComp = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryCard, isActive && styles.categoryCardActive]}
              onPress={() => {
                setActiveCategory(cat.id as any);
                if (cat.id === 'blackbooks') {
                  handleStartCustomizing('deluxe-black-book');
                }
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.categoryIconWrap, isActive && styles.categoryIconWrapActive]}>
                <IconComp size={22} color={isActive ? COLORS.white : COLORS.navy} strokeWidth={2.2} />
              </View>
              {cat.badge && (
                <View style={[styles.catBadge, isActive && styles.catBadgeActive, cat.badge === 'COMING SOON' && styles.catBadgeComingSoon]}>
                  <Text style={[styles.catBadgeText, isActive && styles.catBadgeTextActive, cat.badge === 'COMING SOON' && styles.catBadgeTextComingSoon]}>
                    {cat.badge}
                  </Text>
                </View>
              )}
              <Text style={[styles.categoryLabel, isActive && styles.categoryLabelActive]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ================= 2b. COMING SOON BANNER FOR EXPRESS & THESIS ================= */}
      {activeCategory !== 'blackbooks' && (
        <View style={styles.comingSoonBanner}>
          <Clock size={18} color="#FBBF24" />
          <View style={{ flex: 1 }}>
            <Text style={styles.comingSoonTitle}>
              {activeCategory === 'express' ? '⚡ Express 24h Dispatch' : '🎓 Thesis & PhD Archival Binding'} - Coming Soon!
            </Text>
            <Text style={styles.comingSoonSubtitle}>
              We are finalizing fast-track logistics and archival binding threads. In the meantime, the university-accredited Premium Executive Black Book is available for instant customization.
            </Text>
          </View>
          <TouchableOpacity 
            style={styles.comingSoonActionBtn}
            onPress={() => {
              setActiveCategory('blackbooks');
              handleStartCustomizing('deluxe-black-book');
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.comingSoonActionText}>Order Now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ================= 4. PROMOTIONAL HERO BANNER ================= */}
      <View style={styles.heroPromoCard}>
        <View style={styles.promoDecorativeCircleLeft}>
          <Image 
            source={{ uri: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=300&q=80' }} 
            style={styles.promoBookThumb}
          />
        </View>

        <View style={styles.promoCenterContent}>
          <View style={styles.promoTagRow}>
            <Sparkles size={13} color="#FBBF24" />
            <Text style={styles.promoTagName}>Viva & Submission Season</Text>
          </View>
          <Text style={styles.promoBigOffer}>Flat ₹100 OFF on 3+ Copies!</Text>
          <TouchableOpacity 
            style={styles.promoOrderNowBtn}
            onPress={() => handleStartCustomizing('deluxe-black-book')}
            activeOpacity={0.88}
          >
            <Text style={styles.promoOrderNowText}>ORDER NOW</Text>
            <ArrowRight size={13} color={COLORS.navy} strokeWidth={2.6} />
          </TouchableOpacity>
        </View>

        <View style={styles.promoDecorativeCircleRight}>
          <Image 
            source={{ uri: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=300&q=80' }} 
            style={styles.promoBookThumb}
          />
        </View>
      </View>

      {/* =====
      =========== 5. QUICK DEAL TILES (SMOOTH HORIZONTAL MARQUEE) ================= */}
      <View style={styles.marqueeSection}>
        <View style={styles.marqueeHeaderRow}>
          <Text style={styles.marqueeSectionTitle}>Exclusive Delivery & Packaging Perks</Text>
          <Text style={styles.marqueeLiveIndicator}>● LIVE PERKS</Text>
        </View>
        <View style={styles.marqueeContainer}>
          <Animated.View style={[styles.marqueeTrack, { transform: [{ translateX: marqueeAnim }] }]}>
            {marqueeTiles.map((tile, index) => {
              const IconC = tile.icon;
              return (
                <TouchableOpacity 
                  key={`${tile.id}-${index}`}
                  style={styles.dealTileCard}
                  onPress={() => handleStartCustomizing('deluxe-black-book')}
                  activeOpacity={0.85}
                >
                  <View style={styles.dealTileTopRow}>
                    <Text style={styles.dealTileHeading} numberOfLines={1}>{tile.title}</Text>
                    <IconC size={15} color={tile.color} />
                  </View>
                  <Text style={styles.dealTileSub} numberOfLines={1}>{tile.subtitle}</Text>
                  <View style={[styles.dealTileTag, { backgroundColor: `${tile.color}18` }]}>
                    <Text style={[styles.dealTileTagText, { color: tile.color }]}>{tile.tag}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </Animated.View>
        </View>
      </View>

      {/* ================= 7. PRODUCT CARD: ONLY PREMIUM EXECUTIVE DELUX BLACK BOOK ================= */}
      <View style={styles.productsSection}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>Executive Deluxe Edition</Text>
            <Text style={styles.sectionSubtitle}>Single University Submission & Accredited Standard</Text>
          </View>
          <View style={styles.accreditedBadge}>
            <Award size={13} color="#FBBF24" />
            <Text style={styles.accreditedBadgeText}>UNIVERSITY ACCREDITED</Text>
          </View>
        </View>

        <View style={styles.productsGrid}>
          {displayedProducts.map((product) => {
            const isWish = wishlist.includes(product.id);
            return (
              <View key={product.id} style={styles.productCard}>
                {/* Thumbnail Container with Discount Banner & Wishlist Heart */}
                <View style={styles.imageWrap}>
                  <Image source={{ uri: product.image }} style={styles.productImage} resizeMode="cover" />
                  
                  {/* Heart Button */}
                  <TouchableOpacity 
                    style={styles.wishlistBtn}
                    onPress={() => toggleWishlist(product.id)}
                    activeOpacity={0.85}
                    accessibilityLabel="Toggle Wishlist"
                  >
                    <Heart 
                      size={17} 
                      color={isWish ? COLORS.darkOrange : COLORS.white} 
                      fill={isWish ? COLORS.darkOrange : 'rgba(0,0,0,0.3)'} 
                    />
                  </TouchableOpacity>

                  {/* Bottom Image Discount Ribbon */}
                  <View style={styles.discountRibbon}>
                    <Text style={styles.discountRibbonText}>
                      SAVE ₹{product.originalPrice - product.startingPrice} • UNIVERSITY COMPLIANT
                    </Text>
                  </View>
                </View>

                {/* Details Container */}
                <View style={styles.cardDetails}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{product.name}</Text>
                  
                  <View style={styles.cardPriceRow}>
                    <Text style={styles.cardPrice}>₹{product.startingPrice}</Text>
                    <Text style={styles.cardOriginalPrice}>₹{product.originalPrice}</Text>
                  </View>

                  {/* Rating Badge */}
                  <View style={styles.ratingRow}>
                    <View style={styles.ratingPill}>
                      <Star size={11} color={COLORS.white} fill={COLORS.white} />
                      <Text style={styles.ratingPillText}>{product.rating}</Text>
                    </View>
                    <Text style={styles.turnaroundText}>• {product.specifications.turnaround}</Text>
                  </View>

                  <Text style={styles.specsCategoryText} numberOfLines={1}>
                    {product.specifications.binding} • {product.category}
                  </Text>

                  {/* Customize / Order Action Button */}
                  <TouchableOpacity 
                    style={styles.customizeCardBtn}
                    onPress={() => handleStartCustomizing(product.id)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.customizeCardBtnText}>Customize & Order</Text>
                    <ArrowRight size={13} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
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
    paddingBottom: 60,
  },

  /* 1. Header */
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  locationBlock: {
    flex: 1,
    marginRight: 12,
  },
  locationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    maxWidth: 240,
    letterSpacing: -0.3,
  },
  locationSubText: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
    marginTop: 2,
    maxWidth: 280,
  },
  profileAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircleGuest: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
  },
  avatarCircleRegistered: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },

  /* 2. Category Row */
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 8,
  },
  categoryCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: RADIUS.lg,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    position: 'relative',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  categoryCardActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
  categoryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEEFE3',
  },
  categoryIconWrapActive: {
    backgroundColor: COLORS.darkOrange,
  },
  catBadge: {
    position: 'absolute',
    top: 6,
    right: 4,
    backgroundColor: '#FFDBCF',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: RADIUS.full,
  },
  catBadgeComingSoon: {
    backgroundColor: '#EEEFE3',
  },
  catBadgeActive: {
    backgroundColor: COLORS.darkOrange,
  },
  catBadgeText: {
    fontSize: 7.5,
    fontWeight: '800',
    color: '#822700',
  },
  catBadgeTextComingSoon: {
    color: COLORS.mutedText,
  },
  catBadgeTextActive: {
    color: COLORS.white,
  },
  comingSoonBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: RADIUS.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  comingSoonTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
  },
  comingSoonSubtitle: {
    fontSize: 10.5,
    color: COLORS.secondaryText,
    marginTop: 2,
    lineHeight: 14,
  },
  comingSoonActionBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  comingSoonActionText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },
  categoryLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.navy,
    marginTop: 6,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  categoryLabelActive: {
    color: COLORS.white,
  },

  /* 4. Promotional Hero Banner */
  heroPromoCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: RADIUS.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(212, 163, 115, 0.4)',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  promoDecorativeCircleLeft: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#D4A373',
  },
  promoDecorativeCircleRight: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#EC5E27',
  },
  promoBookThumb: {
    width: '100%',
    height: '100%',
  },
  promoCenterContent: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  promoTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  promoTagName: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.darkOrange,
    letterSpacing: 0.5,
  },
  promoBigOffer: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.navy,
    textAlign: 'center',
    marginVertical: 4,
    letterSpacing: -0.3,
  },
  promoOrderNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    marginTop: 4,
  },
  promoOrderNowText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.4,
  },

  /* 5. Deal Tiles & Marquee */
  marqueeSection: {
    marginTop: 18,
  },
  marqueeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  marqueeSectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: 0.3,
  },
  marqueeLiveIndicator: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#16A34A',
    letterSpacing: 0.5,
  },
  marqueeContainer: {
    overflow: 'hidden',
    width: '100%',
  },
  marqueeTrack: {
    flexDirection: 'row',
    gap: 10,
    paddingLeft: 16,
  },
  dealTileCard: {
    width: 152,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: RADIUS.lg,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
    } as any : {}),
  },
  dealTileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dealTileHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.navy,
    flex: 1,
    marginRight: 4,
  },
  dealTileSub: {
    fontSize: 9.5,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  dealTileTag: {
    marginTop: 8,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  dealTileTagText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  /* 7. Product Cards */
  productsSection: {
    paddingHorizontal: 16,
    marginTop: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  accreditedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEEFE3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
  },
  accreditedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: 0.4,
  },
  productsGrid: {
    gap: 16,
  },
  productCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  imageWrap: {
    width: '100%',
    height: 170,
    position: 'relative',
    backgroundColor: '#EEEFE3',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.06)',
  },
  discountRibbon: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(11, 31, 58, 0.90)',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  discountRibbonText: {
    color: '#D6E3FF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardDetails: {
    padding: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: -0.3,
  },
  cardPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
  },
  cardPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.navy,
  },
  cardOriginalPrice: {
    fontSize: 13,
    color: COLORS.mutedText,
    textDecorationLine: 'line-through',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#16A34A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  ratingPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.white,
  },
  turnaroundText: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  specsCategoryText: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 4,
  },
  customizeCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginTop: 12,
  },
  customizeCardBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
});
