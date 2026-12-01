import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { ShieldCheck, FileText, Check, X, ArrowRight } from 'lucide-react-native';

interface TermsModalProps {
  visible: boolean;
  onAccept: () => void;
  onDecline?: () => void;
  alreadyAccepted?: boolean;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  visible,
  onAccept,
  onDecline,
  alreadyAccepted = false,
}) => {
  const [checked, setChecked] = useState(alreadyAccepted);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDecline}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBadge}>
                <FileText size={18} color={COLORS.navy} />
              </View>
              <View>
                <Text style={styles.title}>Terms & Conditions</Text>
                <Text style={styles.subtitle}>Student Service Agreement & Privacy Policy</Text>
              </View>
            </View>
            {onDecline && (
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onDecline}
                accessibilityLabel="Close terms"
              >
                <X size={18} color={COLORS.navy} />
              </TouchableOpacity>
            )}
          </View>

          {/* Scrollable Legal Text */}
          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={true}>
            <View style={styles.clauseBlock}>
              <Text style={styles.clauseHeading}>1. Academic Black Book Specifications & Foil Stamping</Text>
              <Text style={styles.clauseBody}>
                All Executive Deluxe Black Books are manufactured using Midnight Black Rexine hardbound covers and 24K Gold hot-foil embossing on 100 GSM Royal Executive Bond paper. Please verify your Name, Seat Number, Year, Semester, College Name, and Project Title carefully before checkout, as hot-foil stamping cannot be altered once pressed.
              </Text>
            </View>

            <View style={styles.clauseBlock}>
              <Text style={styles.clauseHeading}>2. Document Confidentiality & Copyright</Text>
              <Text style={styles.clauseBody}>
                By uploading your PDF or Word manuscript, you confirm that you own or have academic authorization to print the submitted material. Print Bizz keeps all student manuscripts strictly confidential and deletes production print buffers after order fulfillment.
              </Text>
            </View>

            <View style={styles.clauseBlock}>
              <Text style={styles.clauseHeading}>3. Online Payment (Razorpay) & Cancellations</Text>
              <Text style={styles.clauseBody}>
                Orders are processed exclusively via secure Razorpay online payment (UPI, Cards, and Net Banking). Cash on Delivery is currently unavailable. Customized hardbound orders enter production immediately after payment verification and cannot be cancelled once printing begins.
              </Text>
            </View>

            <View style={styles.clauseBlock}>
              <Text style={styles.clauseHeading}>4. Campus vs. Home Doorstep Delivery</Text>
              <Text style={styles.clauseBody}>
                Standard Campus Delivery to verified colleges is free for orders ₹699 and above (₹49 below ₹699). Home Doorstep Delivery incurs an additional home-delivery handling charge of ₹79 per order.
              </Text>
            </View>

            <View style={styles.clauseBlock}>
              <Text style={styles.clauseHeading}>5. Location, Google Account & Student Verification</Text>
              <Text style={styles.clauseBody}>
                After accepting these terms, you may connect your Google account, locate or search your college campus to auto-fetch your official delivery address, and store your academic details (Name, Seat Number, Year, and Semester) for streamlined Black Book cover embossing.
              </Text>
            </View>
          </ScrollView>

          {/* Checkbox & Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setChecked((prev) => !prev)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkboxBox, checked && styles.checkboxBoxActive]}>
                {checked && <Check size={13} color={COLORS.white} strokeWidth={3} />}
              </View>
              <Text style={styles.checkboxLabel}>
                I have read and agree to the Print Bizz Terms & Conditions and Student Privacy Policy.
              </Text>
            </TouchableOpacity>

            <View style={styles.btnRow}>
              {onDecline && (
                <TouchableOpacity
                  style={styles.declineBtn}
                  onPress={onDecline}
                  activeOpacity={0.8}
                >
                  <Text style={styles.declineBtnText}>Cancel</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.acceptBtn, !checked && styles.acceptBtnDisabled]}
                onPress={checked ? onAccept : undefined}
                disabled={!checked}
                activeOpacity={checked ? 0.85 : 1}
              >
                <ShieldCheck size={16} color={COLORS.white} />
                <Text style={styles.acceptBtnText}>Agree & Continue</Text>
                <ArrowRight size={15} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 31, 58, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.base,
    zIndex: 9999,
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
    overflow: 'hidden',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
        } as any)
      : {}),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(11, 31, 58, 0.08)',
    backgroundColor: '#FAFAEE',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: '#FFDBCF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    backgroundColor: '#EEEFE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: SPACING.lg,
    maxHeight: 360,
  },
  clauseBlock: {
    marginBottom: SPACING.md,
  },
  clauseHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 4,
  },
  clauseBody: {
    fontSize: 12,
    color: COLORS.secondaryText,
    lineHeight: 18,
  },
  footer: {
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(11, 31, 58, 0.08)',
    backgroundColor: '#FAFAEE',
    gap: SPACING.md,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxActive: {
    backgroundColor: COLORS.darkOrange,
    borderColor: COLORS.darkOrange,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy,
    lineHeight: 17,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  declineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    backgroundColor: '#EEEFE3',
  },
  declineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
  },
  acceptBtnDisabled: {
    backgroundColor: '#94A3B8',
    opacity: 0.75,
  },
  acceptBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
});
