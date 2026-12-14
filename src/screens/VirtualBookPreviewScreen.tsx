import React, { useState, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Platform,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';
import { processUploadedFile } from '../services/documentService';
import { InteractiveBook } from '../components/InteractiveBook';
import { 
  Maximize2, 
  Minimize2, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight, 
  ShieldCheck, 
  Edit3,
  UploadCloud 
} from 'lucide-react-native';

export const VirtualBookPreviewScreen: React.FC = () => {
  const { 
    uploadedDocument, 
    setUploadedDocument, 
    customization, 
    updateCustomization,
    navigateTo, 
    isUploading, 
    setIsUploading, 
    addToCart,
    currentPrice 
  } = useAppStore();

  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: any) => {
    const file = e.target?.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    try {
      const doc = await processUploadedFile(file);
      setUploadedDocument(doc, file);
      if (doc.extractedMetadata) {
        updateCustomization((prev) => ({
          cover: {
            ...prev.cover,
            projectTitle: prev.cover.projectTitle || doc.extractedMetadata?.title || prev.cover.projectTitle,
            studentName: prev.cover.studentName || doc.extractedMetadata?.studentName || prev.cover.studentName,
            collegeName: prev.cover.collegeName || doc.extractedMetadata?.collegeName || prev.cover.collegeName,
            academicYear: doc.extractedMetadata?.academicYear || prev.cover.academicYear,
          },
        }));
      }
    } catch (err: any) {
      setUploadError(err.message || 'Failed to read document');
    } finally {
      setIsUploading(false);
    }
  };

  const windowWidth = Dimensions.get('window').width;
  const bookWidth = Math.min(360, Math.max(280, windowWidth - 36));
  const bookHeight = Math.round(bookWidth * 1.42);

  return (
    <View style={[styles.container, isFullScreen && styles.fullScreenContainer]}>
      {/* Hidden Web File Input */}
      {Platform.OS === 'web' && (
        <input 
          type="file"
          ref={fileInputRef as any}
          style={{ display: 'none' }}
          accept=".pdf,.doc,.docx"
          onChange={handleFileChange}
        />
      )}

      {/* Top Toolbar - Fully Responsive, Never Blows Out Mobile Viewport */}
      <View style={styles.toolbar}>
        <View style={styles.titleBadge}>
          <Sparkles size={14} color={COLORS.darkOrange} />
          <Text style={styles.titleBadgeText}>LIVE VIRTUAL BOOK PREVIEW</Text>
        </View>

        {uploadedDocument ? (
          <View style={styles.verifiedDocBadge}>
            <CheckCircle2 size={13} color={COLORS.success} />
            <Text style={styles.verifiedDocBadgeText} numberOfLines={1}>
              {uploadedDocument.name} • {uploadedDocument.pageCount} Pages
            </Text>
          </View>
        ) : (
          <TouchableOpacity 
            style={styles.uploadDocPill}
            onPress={() => fileInputRef.current?.click()}
          >
            <UploadCloud size={13} color={COLORS.darkOrange} />
            <Text style={styles.uploadDocPillText}>Upload PDF</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity 
          style={styles.toolIconBtn}
          onPress={() => setIsFullScreen(!isFullScreen)}
          accessibilityLabel="Full Screen"
        >
          {isFullScreen ? (
            <Minimize2 size={16} color={COLORS.white} />
          ) : (
            <Maximize2 size={16} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>

      {/* Responsive Book Stage */}
      <ScrollView 
        style={styles.stageScrollView} 
        contentContainerStyle={styles.stageContent}
        showsVerticalScrollIndicator={false}
      >
        {isUploading && (
          <View style={styles.loadingBanner}>
            <ActivityIndicator size="small" color={COLORS.darkOrange} />
            <Text style={styles.loadingBannerText}>Rendering authentic PDF pages...</Text>
          </View>
        )}
        {uploadError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{uploadError}</Text>
          </View>
        )}

        <View style={styles.bookStage}>
          <InteractiveBook
            bookTitle={customization.cover.projectTitle}
            bookAuthor={customization.cover.studentName}
            collegeName={customization.cover.collegeName}
            university={customization.cover.university}
            rollNumber={customization.cover.rollNumber}
            degreeBranch={customization.cover.degreeBranch}
            academicYear={customization.cover.academicYear}
            semester={customization.cover.semester}
            guideName={customization.cover.guideName}
            embossingFoil={customization.cover.embossingFoil}
            coverColor="#0B0E14"
            uploadedDocument={uploadedDocument}
            customization={customization}
            width={bookWidth}
            height={bookHeight}
          />
        </View>

        {/* Real-Time Action Bar */}
        <View style={styles.documentActionBar}>
          <View style={styles.docDetailsCol}>
            <View style={styles.statusRow}>
              <ShieldCheck size={16} color={COLORS.success} />
              <Text style={styles.docActionHeading}>
                Preflight Verification
              </Text>
            </View>
            <Text style={styles.docActionSub}>
              {uploadedDocument 
                ? `${uploadedDocument.name} (${(uploadedDocument.size / (1024 * 1024)).toFixed(2)} MB) • ${customization.paperGSM} • ${customization.cover.embossingFoil}`
                : `Customized Black Book structure. Click front cover or buttons to flip through pages.`}
            </Text>
          </View>

          <View style={styles.docActionButtons}>
            <TouchableOpacity 
              style={styles.reUploadBtn}
              onPress={() => navigateTo('customize')}
              activeOpacity={0.8}
            >
              <Edit3 size={14} color={COLORS.white} />
              <Text style={styles.reUploadBtnText}>Edit Details</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.proceedCustomBtn}
              onPress={() => {
                addToCart();
                navigateTo('checkout');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.proceedCustomBtnText}>Confirm & Checkout (₹{currentPrice.total})</Text>
              <ArrowRight size={14} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export const DocumentPreviewScreen = VirtualBookPreviewScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
  },
  fullScreenContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    backgroundColor: '#FAFAEE',
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(11, 31, 58, 0.08)',
    gap: 8,
    width: '100%',
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  titleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFDBCF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(236, 94, 39, 0.2)',
  },
  titleBadgeText: {
    color: '#822700',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  verifiedDocBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    maxWidth: 240,
  },
  verifiedDocBadgeText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '600',
  },
  uploadDocPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
  },
  uploadDocPillText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  toolIconBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.1)',
  },
  stageScrollView: {
    flex: 1,
    width: '100%',
  },
  stageContent: {
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  bookStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  documentActionBar: {
    maxWidth: 820,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginTop: SPACING.lg,
    marginBottom: SPACING.xxl,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  docDetailsCol: {
    flex: 1,
    minWidth: 240,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  docActionHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  docActionSub: {
    fontSize: 11,
    color: COLORS.secondaryText,
    lineHeight: 16,
  },
  docActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  reUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.12)',
  },
  reUploadBtnText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  proceedCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  proceedCustomBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
  },
  loadingBannerText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: '#FFDAD6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BA1A1A',
  },
  errorBannerText: {
    color: '#93000A',
    fontSize: 13,
    fontWeight: '600',
  },
});
