import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';
import { Plus, Minus, ShoppingBag } from 'lucide-react-native';

interface StickyActionBarProps {
  onActionPress?: () => void;
  actionTitle?: string;
  showQuantity?: boolean;
}

export const StickyActionBar: React.FC<StickyActionBarProps> = ({
  onActionPress,
  actionTitle = 'Add to Cart',
  showQuantity = true,
}) => {
  const { currentPrice, customization, updateCustomization, addToCart } = useAppStore();

  const handleMinus = () => {
    if (customization.copies > 1) {
      updateCustomization({ copies: customization.copies - 1 });
    }
  };

  const handlePlus = () => {
    updateCustomization({ copies: customization.copies + 1 });
  };

  const handlePress = () => {
    if (onActionPress) {
      onActionPress();
    } else {
      addToCart();
    }
  };

  return (
    <View style={styles.outerContainer}>
      <View style={styles.bar}>
        {/* Left: Dynamic Pricing & Configuration summary */}
        <View style={styles.priceContainer}>
          <Text style={styles.estLabel}>ESTIMATED TOTAL</Text>
          <View style={styles.priceRow}>
            <Text style={styles.currencySymbol}>₹</Text>
            <Text style={styles.priceAmount}>{currentPrice.total}</Text>
            {customization.copies > 1 && (
              <Text style={styles.unitNote}>
                (₹{currentPrice.unitPrice}/copy)
              </Text>
            )}
          </View>
          <Text style={styles.specSummary} numberOfLines={1}>
            {customization.paperSize} • {customization.paperGSM.split(' ')[0]} GSM • {customization.binding.split(' ')[0]}
          </Text>
        </View>

        {/* Middle: Interactive Quantity Selector (Matching Reference 4) */}
        {showQuantity && (
          <View style={styles.qtyContainer}>
            <TouchableOpacity 
              style={[styles.qtyBtn, customization.copies <= 1 && styles.qtyBtnDisabled]} 
              onPress={handleMinus}
              disabled={customization.copies <= 1}
              accessibilityLabel="Decrease copies"
            >
              <Minus size={14} color={customization.copies <= 1 ? COLORS.mutedText : COLORS.navy} />
            </TouchableOpacity>
            
            <View style={styles.qtyNumberBox}>
              <Text style={styles.qtyNumber}>
                {customization.copies.toString().padStart(2, '0')}
              </Text>
              <Text style={styles.qtyLabel}>Copies</Text>
            </View>

            <TouchableOpacity 
              style={styles.qtyBtn} 
              onPress={handlePlus}
              accessibilityLabel="Increase copies"
            >
              <Plus size={14} color={COLORS.navy} />
            </TouchableOpacity>
          </View>
        )}

        {/* Right: CTA Button */}
        <TouchableOpacity 
          style={styles.actionBtn} 
          onPress={handlePress}
          activeOpacity={0.85}
          accessibilityLabel={actionTitle}
        >
          <ShoppingBag size={18} color={COLORS.white} />
          <Text style={styles.actionBtnText}>{actionTitle}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(11, 31, 58, 0.08)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    width: '100%',
    alignItems: 'center',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 12,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 1000,
    gap: SPACING.md,
  },
  priceContainer: {
    flex: 1.2,
  },
  estLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.secondaryText,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  priceAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.navy,
    letterSpacing: -0.5,
  },
  unitNote: {
    fontSize: 11,
    color: COLORS.secondaryText,
    fontWeight: '600',
    marginLeft: 4,
  },
  specSummary: {
    fontSize: 11,
    color: COLORS.darkOrange,
    fontWeight: '600',
    marginTop: 1,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEEFE3',
    borderRadius: RADIUS.md,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  qtyBtnDisabled: {
    opacity: 0.4,
    backgroundColor: 'transparent',
  },
  qtyNumberBox: {
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  qtyLabel: {
    fontSize: 8,
    fontWeight: '600',
    color: COLORS.secondaryText,
    marginTop: -2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.navy,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: 0.2,
  },
});
