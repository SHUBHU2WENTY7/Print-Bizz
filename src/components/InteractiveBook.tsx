import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
  Image,
  ScrollView,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCcw,
  X,
  BookOpen,
  FileText,
  GraduationCap,
  Sparkles,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { CustomizationState, UploadedDocument } from '../types';

const REXINE_TEXTURE = require('../../assets/rexine_texture.jpg');

export interface BookPage {
  title?: string;
  content: React.ReactNode;
  backContent?: React.ReactNode;
  pageNumber: number;
}

export interface InteractiveBookProps {
  coverImage?: string;
  bookTitle?: string;
  bookAuthor?: string;
  collegeName?: string;
  university?: string;
  rollNumber?: string;
  degreeBranch?: string;
  academicYear?: string;
  semester?: string;
  guideName?: string;
  embossingFoil?: 'Gold Foil';
  coverColor?: string;
  uploadedDocument?: UploadedDocument | null;
  customization?: CustomizationState;
  pages?: BookPage[];
  className?: string;
  width?: number;
  height?: number;
}

const BOOK_OPEN_DURATION = 1.5;
const FLIP_EASING = 'cubic-bezier(0.25, 0, 0, 1)';
const PAGE_EASING = 'cubic-bezier(0.645, 0.045, 0.355, 1)';

export const InteractiveBook: React.FC<InteractiveBookProps> = ({
  coverImage,
  bookTitle,
  bookAuthor,
  collegeName,
  university,
  rollNumber,
  degreeBranch,
  academicYear = '2025-2026',
  semester,
  guideName,
  uploadedDocument = null,
  customization,
  pages: customPages,
  width = 340,
  height = 485,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(-1);
  const [isHovering, setIsHovering] = useState(false);
  const [windowWidth, setWindowWidth] = useState(Dimensions.get('window').width);

  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }: { window: any }) => {
      setWindowWidth(window.width);
    });
    return () => sub?.remove();
  }, []);

  const finalTitle =
    (bookTitle || customization?.cover?.projectTitle || uploadedDocument?.extractedMetadata?.title || '').trim() ||
    'PROJECT TITLE';
  const finalAuthor =
    (bookAuthor || customization?.cover?.studentName || uploadedDocument?.extractedMetadata?.studentName || '').trim() ||
    'STUDENT NAME';
  const finalCollege =
    (collegeName || customization?.cover?.collegeName || uploadedDocument?.extractedMetadata?.collegeName || '').trim() ||
    'UNIVERSITY / COLLEGE NAME';
  const finalUniversity = (university || customization?.cover?.university || '').trim();
  const finalRollNumber = (rollNumber || customization?.cover?.rollNumber || '').trim();
  const finalDegree = (degreeBranch || customization?.cover?.degreeBranch || '').trim() || 'BACHELOR OF TECHNOLOGY';
  const finalGuide = (guideName || customization?.cover?.guideName || '').trim();
  const finalYear =
    academicYear || customization?.cover?.academicYear || uploadedDocument?.extractedMetadata?.academicYear || '2025-2026';
  const finalSemester = (semester || customization?.cover?.semester || '').trim();

  // Strictly Midnight Black Rexine & 24K Gold Foil
  const foilHex = '#F5D061';
  const foilBorderHex = '#D4AF37';

  // Render a single document page node for Web or Native
  const renderDocPageNode = useCallback(
    (pageNum: number, totalPages: number) => {
      const idx = pageNum - 1;
      const renderedImg = uploadedDocument?.renderedPages?.[idx];
      const pageText =
        uploadedDocument?.extractedText?.[idx] ||
        `[Page ${pageNum} of ${totalPages} — ${uploadedDocument?.name || 'Black Book'}]\n\nFormatted for 100 GSM Royal Executive Bond paper with verified academic margins and archival binding tolerances.`;

      if (renderedImg) {
        return (
          <View style={styles.renderedPageWrap}>
            <Image source={{ uri: renderedImg }} style={styles.renderedPageImg} resizeMode="contain" />
          </View>
        );
      }

      return (
        <ScrollView style={styles.manuscriptScroll} contentContainerStyle={styles.manuscriptInner} showsVerticalScrollIndicator={false}>
          <Text style={styles.manuscriptRunningHead} numberOfLines={1}>
            {finalCollege.toUpperCase()}
          </Text>
          {pageNum === 1 && (
            <View style={styles.manuscriptTitleBlock}>
              <Text style={styles.manuscriptSub}>A PROJECT REPORT ON</Text>
              <Text style={styles.manuscriptTitle}>{finalTitle}</Text>
              <Text style={styles.manuscriptAuthor}>Submitted by {finalAuthor}</Text>
            </View>
          )}
          <Text style={styles.manuscriptBody}>{pageText}</Text>
        </ScrollView>
      );
    },
    [uploadedDocument, finalCollege, finalTitle, finalAuthor]
  );

  // Build double-sided BookPage[] leaves from uploadedDocument or fallback
  const pages: BookPage[] = React.useMemo(() => {
    if (customPages && customPages.length > 0) {
      return customPages;
    }

    if (uploadedDocument) {
      const totalDocPages = Math.max(
        1,
        uploadedDocument.renderedPages?.length ||
          uploadedDocument.extractedText?.length ||
          uploadedDocument.pageCount ||
          1
      );
      // Cap interactive 3D leaves at 24 leaves (48 sides) for smooth browser 3D compositing
      const cappedDocPages = Math.min(totalDocPages, 48);
      const leafCount = Math.ceil(cappedDocPages / 2);
      const built: BookPage[] = [];

      for (let leafIdx = 0; leafIdx < leafCount; leafIdx++) {
        const frontDocNum = leafIdx * 2 + 1;
        const backDocNum = leafIdx * 2 + 2;
        const hasBackDoc = backDocNum <= cappedDocPages;

        built.push({
          pageNumber: leafIdx + 1,
          title: frontDocNum === 1 ? 'Title & Abstract' : undefined,
          content: renderDocPageNode(frontDocNum, totalDocPages),
          backContent: hasBackDoc ? renderDocPageNode(backDocNum, totalDocPages) : undefined,
        });
      }
      return built;
    }

    return [
      {
        pageNumber: 1,
        title: 'Black Book Preview',
        content: (
          <View style={styles.emptyNoticeBox}>
            <FileText size={32} color={COLORS.navy} />
            <Text style={styles.emptyNoticeTitle}>Cover & Binding Preview Ready</Text>
            <Text style={styles.emptyNoticeText}>
              Upload your PDF or Word document in Step 2 or from the top toolbar to flip through your actual pages inside this 3D Black Book.
            </Text>
          </View>
        ),
        backContent: (
          <View style={styles.emptyNoticeBox}>
            <GraduationCap size={30} color={COLORS.navy} />
            <Text style={styles.emptyNoticeTitle}>100 GSM Royal Bond</Text>
            <Text style={styles.emptyNoticeText}>
              Midnight Black Rexine Hardbound • 24K Gold Hot-Foil Embossed • Brass Corner Guards.
            </Text>
          </View>
        ),
      },
    ];
  }, [customPages, uploadedDocument, renderDocPageNode]);

  const widthNum = typeof width === 'number' ? width : 340;
  const heightNum = typeof height === 'number' ? height : 485;

  const handleOpenBook = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleCloseBook = useCallback((e?: any) => {
    e?.stopPropagation?.();
    setIsOpen(false);
    setCurrentPageIndex(-1);
  }, []);

  const nextPage = useCallback(
    (e?: any) => {
      e?.stopPropagation?.();
      setCurrentPageIndex((prev) => (prev < pages.length - 1 ? prev + 1 : prev));
    },
    [pages.length]
  );

  const prevPage = useCallback((e?: any) => {
    e?.stopPropagation?.();
    setCurrentPageIndex((prev) => (prev >= 0 ? prev - 1 : -1));
  }, []);

  const restartBook = useCallback((e?: any) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setIsOpen(true);
    setCurrentPageIndex(-1);
  }, []);

  // Keyboard navigation matching InteractiveBook
  useEffect(() => {
    if (Platform.OS !== 'web' || !isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextPage();
      if (e.key === 'ArrowLeft') prevPage();
      if (e.key === 'Escape') handleCloseBook();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, nextPage, prevPage, handleCloseBook]);

  // Responsive scale so 2-page spread never clips on narrow viewports
  const spreadScale = isOpen
    ? Math.min(1, Math.max(0.45, (windowWidth - 36) / (widthNum * 2 + 24)))
    : Math.min(1, (windowWidth - 32) / widthNum);

  // ==================== WEB 3D INTERACTIVE BOOK (EXACT USER UI) ====================
  if (Platform.OS === 'web') {
    const stageHeight = Math.round(heightNum * spreadScale) + 96;

    return (
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: stageHeight,
          perspective: '2000px',
          userSelect: 'none',
          overflow: 'visible',
        }}
      >
        {/* Scaled wrapper for mobile responsiveness while preserving 3D book shift */}
        <div
          style={{
            transform: `scale(${spreadScale})`,
            transformOrigin: 'center center',
            transformStyle: 'preserve-3d',
            transition: `transform ${BOOK_OPEN_DURATION}s ${FLIP_EASING}`,
          }}
        >
          {/* Main Book Container — shifts right by widthNum / 2 when open */}
          <div
            style={{
              position: 'relative',
              width: widthNum,
              height: heightNum,
              transformStyle: 'preserve-3d',
              transform: `translateX(${isOpen ? widthNum / 2 : 0}px)`,
              transition: `transform ${BOOK_OPEN_DURATION}s ${FLIP_EASING}`,
            }}
          >
            {/* Front Cover */}
            <div
              onClick={!isOpen ? handleOpenBook : undefined}
              onMouseEnter={() => !isOpen && setIsHovering(true)}
              onMouseLeave={() => setIsHovering(false)}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: `rotateY(${isOpen ? -180 : isHovering ? -15 : 0}deg)`,
                zIndex: isOpen ? 0 : 100,
                transition: `transform ${BOOK_OPEN_DURATION}s ${FLIP_EASING}, z-index 0s linear ${
                  isOpen ? BOOK_OPEN_DURATION * 0.6 : BOOK_OPEN_DURATION * 0.4
                }s`,
                cursor: !isOpen ? 'pointer' : 'default',
              }}
            >
              {/* Front Face (Midnight Black Rexine + 24K Gold Foil Cover) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(0.5px)',
                  borderRadius: '2px 8px 8px 2px',
                  overflow: 'hidden',
                  backgroundColor: '#0A0D12',
                  boxShadow: '0 22px 45px -10px rgba(0,0,0,0.55)',
                }}
              >
                {coverImage ? (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundImage: `url(${coverImage})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      transform: isHovering && !isOpen ? 'scale(1.03)' : 'scale(1)',
                      transition: 'transform 0.7s ease',
                    }}
                  />
                ) : (
                  <Image source={REXINE_TEXTURE} style={StyleSheet.absoluteFill} resizeMode="cover" />
                )}

                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.22) 55%, rgba(0,0,0,0.35) 100%)',
                  }}
                />

                {/* Spine Highlight matching interactive-book.tsx */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 16,
                    background: 'linear-gradient(to right, rgba(255,255,255,0.26), transparent)',
                    opacity: 0.45,
                    zIndex: 5,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: 0,
                    bottom: 0,
                    width: 1,
                    backgroundColor: 'rgba(0,0,0,0.45)',
                    zIndex: 5,
                  }}
                />

                {/* Black Book Gold Foil Stamped Frame */}
                <View style={[styles.foilOuterFrame, { borderColor: foilHex }]}>
                  <View style={[styles.foilInnerFrame, { borderColor: foilBorderHex }]}>
                    <View style={styles.foilHeaderSection}>
                      <Text style={[styles.foilCollegeText, { color: foilHex }]} numberOfLines={2}>
                        {finalCollege.toUpperCase()}
                      </Text>
                      {finalUniversity ? (
                        <Text style={[styles.foilUnivText, { color: foilHex }]} numberOfLines={1}>
                          AFFILIATED TO {finalUniversity.toUpperCase()}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.crestSealWrap}>
                      <View style={[styles.sealOuterRing, { borderColor: foilHex }]}>
                        <View style={[styles.sealInnerRing, { borderColor: foilBorderHex }]}>
                          <GraduationCap size={18} color={foilHex} strokeWidth={2} />
                        </View>
                      </View>
                      <View style={styles.sealStarsRow}>
                        <Sparkles size={8} color={foilHex} />
                        <Text style={[styles.sealStarText, { color: foilHex }]}>★ ★ ★ ★</Text>
                        <Sparkles size={8} color={foilHex} />
                      </View>
                    </View>

                    <View style={styles.foilTitleSection}>
                      <Text style={[styles.foilLeadText, { color: foilHex }]}>A PROJECT REPORT ON</Text>
                      <Text style={[styles.foilProjectTitle, { color: foilHex }]} numberOfLines={3}>
                        {finalTitle.toUpperCase()}
                      </Text>
                      <Text style={[styles.foilDegreeText, { color: foilHex }]}>
                        {finalDegree.toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.foilCandidateSection}>
                      <Text style={[styles.foilSubmittedLabel, { color: foilHex }]}>SUBMITTED BY:</Text>
                      <Text style={[styles.foilStudentName, { color: foilHex }]} numberOfLines={1}>
                        {finalAuthor.toUpperCase()}
                      </Text>
                      {finalRollNumber ? (
                        <Text style={[styles.foilRollNo, { color: foilHex }]}>
                          SEAT / ROLL NO: {finalRollNumber}
                        </Text>
                      ) : null}
                    </View>

                    <View style={[styles.foilBottomSection, { borderTopColor: foilBorderHex }]}>
                      {finalGuide ? (
                        <Text style={[styles.foilGuideText, { color: foilHex }]} numberOfLines={1}>
                          GUIDE: {finalGuide.toUpperCase()}
                        </Text>
                      ) : null}
                      <Text style={[styles.foilYearText, { color: foilHex }]}>
                        {finalYear}
                        {finalSemester ? ` • ${finalSemester.toUpperCase()}` : ''}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Brass Corner Protectors */}
                <View style={[styles.brassCorner, styles.brassTL, { borderColor: foilHex }]} />
                <View style={[styles.brassCorner, styles.brassTR, { borderColor: foilHex }]} />
                <View style={[styles.brassCorner, styles.brassBL, { borderColor: foilHex }]} />
                <View style={[styles.brassCorner, styles.brassBR, { borderColor: foilHex }]} />
              </div>

              {/* Back Face (Inner Cover) */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  prevPage();
                }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg) translateZ(0.5px)',
                  borderRadius: '8px 2px 2px 8px',
                  backgroundColor: '#fdfbf7',
                  borderRight: '1px solid #e5e5e5',
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  textAlign: 'center',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.18)',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ opacity: 0.85, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <h2
                    style={{
                      fontFamily: 'Georgia, serif',
                      fontSize: 20,
                      color: '#262626',
                      marginBottom: 8,
                      letterSpacing: '0.03em',
                    }}
                  >
                    {finalTitle}
                  </h2>
                  <div style={{ width: 32, height: 1, backgroundColor: '#d4d4d4', marginBottom: 10 }} />
                  <p
                    style={{
                      fontSize: 11,
                      color: '#737373',
                      textTransform: 'uppercase',
                      letterSpacing: '0.14em',
                      margin: 0,
                    }}
                  >
                    {finalAuthor} • Interactive Edition
                  </p>
                  <p style={{ fontSize: 10, color: '#a3a3a3', marginTop: 8 }}>{finalCollege}</p>
                </div>
              </div>
            </div>

            {/* Pages Stack */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                zIndex: 0,
                transformStyle: 'preserve-3d',
                pointerEvents: 'none',
              }}
            >
              {pages.map((page, index) => {
                const isFlipped = index <= currentPageIndex;
                return (
                  <div
                    key={index}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      transformOrigin: 'left center',
                      transformStyle: 'preserve-3d',
                      backgroundColor: '#fdfbf7',
                      borderRadius: '2px 8px 8px 2px',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                      border: '1px solid #f5f5f5',
                      transform: `rotateY(${isFlipped ? -180 : 0}deg)`,
                      zIndex: isFlipped ? index + 1 : pages.length - index,
                      transition: `transform 0.6s ${PAGE_EASING}`,
                      pointerEvents: 'auto',
                    }}
                  >
                    {/* Front Face (Right Side) */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        nextPage();
                      }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'translateZ(0.5px)',
                        padding: 20,
                        display: 'flex',
                        flexDirection: 'column',
                        backgroundColor: '#fdfbf7',
                        cursor: 'pointer',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          color: '#a3a3a3',
                          textAlign: 'right',
                          marginBottom: 8,
                          fontFamily: 'sans-serif',
                          letterSpacing: '0.06em',
                        }}
                      >
                        {page.pageNumber * 2 - 1}
                      </div>
                      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        {page.title && (
                          <div
                            style={{
                              fontFamily: 'Georgia, serif',
                              fontSize: 16,
                              fontWeight: 600,
                              textAlign: 'center',
                              marginBottom: 10,
                              color: '#262626',
                            }}
                          >
                            {page.title}
                          </div>
                        )}
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                          {page.content}
                        </div>
                      </div>
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          bottom: 0,
                          width: 28,
                          background: 'linear-gradient(to right, rgba(0,0,0,0.06), transparent)',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>

                    {/* Back Face (Left Side) */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        prevPage();
                      }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg) translateZ(0.5px)',
                        backgroundColor: '#fdfbf7',
                        borderRight: '1px solid #e5e5e5',
                        padding: 20,
                        display: 'flex',
                        flexDirection: 'column',
                        cursor: 'pointer',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: 0,
                          bottom: 0,
                          width: 28,
                          background: 'linear-gradient(to left, rgba(0,0,0,0.06), transparent)',
                          pointerEvents: 'none',
                        }}
                      />
                      <div
                        style={{
                          fontSize: 11,
                          color: '#a3a3a3',
                          textAlign: 'left',
                          marginBottom: 8,
                          fontFamily: 'sans-serif',
                          letterSpacing: '0.06em',
                        }}
                      >
                        {page.pageNumber * 2}
                      </div>
                      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        {page.backContent ? (
                          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            {page.backContent}
                          </div>
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.04,
                            }}
                          >
                            <span
                              style={{
                                fontFamily: 'Georgia, serif',
                                fontSize: 80,
                                fontStyle: 'italic',
                                fontWeight: 700,
                                color: '#000',
                              }}
                            >
                              {page.pageNumber * 2}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Back Cover (Static) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  backgroundColor: '#fdfbf7',
                  borderRadius: '2px 8px 8px 2px',
                  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
                  border: '1px solid #e5e5e5',
                  transform: currentPageIndex >= pages.length - 1 ? 'translateZ(0.5px)' : 'translateZ(-1px)',
                  zIndex: currentPageIndex >= pages.length - 1 ? pages.length + 2 : -1,
                  pointerEvents: isOpen && currentPageIndex >= pages.length - 1 ? 'auto' : 'none',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    padding: 28,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    pointerEvents: 'auto',
                  }}
                >
                  <p style={{ fontFamily: 'Georgia, serif', color: '#737373', fontStyle: 'italic', opacity: 0.65 }}>
                    The End
                  </p>
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={restartBook}
                    style={{
                      marginTop: 12,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 18px',
                      borderRadius: 9999,
                      backgroundColor: '#0B1F3A',
                      border: '1px solid #0B1F3A',
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                      position: 'relative',
                      zIndex: 20,
                      boxShadow: '0 4px 12px rgba(11,31,58,0.2)',
                    }}
                  >
                    <RefreshCcw size={14} color="#FFFFFF" /> Read Again
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Close Button when open */}
        {isOpen && (
          <button
            onClick={handleCloseBook}
            aria-label="Close Book"
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              padding: 8,
              borderRadius: 9999,
              backgroundColor: 'rgba(255,255,255,0.88)',
              border: '1px solid rgba(11,31,58,0.12)',
              cursor: 'pointer',
              zIndex: 1000,
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} color="#0B1F3A" />
          </button>
        )}

        {/* Hint / Page Controls */}
        {!isOpen ? (
          <div
            onClick={handleOpenBook}
            style={{
              marginTop: 14,
              color: '#737373',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              zIndex: 50,
            }}
          >
            Click to Open
          </div>
        ) : (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              zIndex: 50,
            }}
          >
            <button
              onClick={prevPage}
              disabled={currentPageIndex < 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid rgba(11,31,58,0.14)',
                backgroundColor: '#FFFFFF',
                cursor: currentPageIndex < 0 ? 'not-allowed' : 'pointer',
                opacity: currentPageIndex < 0 ? 0.45 : 1,
                fontSize: 12,
                fontWeight: 700,
                color: '#0B1F3A',
              }}
            >
              <ChevronLeft size={14} color="#0B1F3A" /> Prev
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#0B1F3A' }}>
              {currentPageIndex < 0
                ? 'Inner Cover'
                : `Spread ${currentPageIndex + 1} of ${pages.length}`}
            </span>
            <button
              type="button"
              onClick={nextPage}
              disabled={currentPageIndex >= pages.length - 1}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid rgba(11,31,58,0.14)',
                backgroundColor: '#FFFFFF',
                cursor: currentPageIndex >= pages.length - 1 ? 'not-allowed' : 'pointer',
                opacity: currentPageIndex >= pages.length - 1 ? 0.45 : 1,
                fontSize: 12,
                fontWeight: 700,
                color: '#0B1F3A',
              }}
            >
              Next <ChevronRight size={14} color="#0B1F3A" />
            </button>
            {currentPageIndex >= 0 && (
              <button
                type="button"
                onClick={restartBook}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #0B1F3A',
                  backgroundColor: '#0B1F3A',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#FFFFFF',
                }}
              >
                <RefreshCcw size={13} color="#FFFFFF" /> Read Again
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== NATIVE FALLBACK (iOS / Android) ====================
  const pageWidth = Math.min(340, Math.max(270, windowWidth - 36));
  const pageHeight = Math.round(pageWidth * 1.42);
  const activeLeaf = currentPageIndex >= 0 ? pages[currentPageIndex] : null;

  return (
    <View style={styles.nativeOuter}>
      {!isOpen ? (
        <TouchableOpacity
          activeOpacity={0.92}
          style={[styles.nativeCover, { width: pageWidth, height: pageHeight }]}
          onPress={handleOpenBook}
        >
          <Image source={REXINE_TEXTURE} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={[styles.foilOuterFrame, { borderColor: foilHex }]}>
            <View style={[styles.foilInnerFrame, { borderColor: foilBorderHex }]}>
              <Text style={[styles.foilCollegeText, { color: foilHex }]} numberOfLines={2}>
                {finalCollege.toUpperCase()}
              </Text>
              <Text style={[styles.foilProjectTitle, { color: foilHex }]} numberOfLines={3}>
                {finalTitle.toUpperCase()}
              </Text>
              <Text style={[styles.foilStudentName, { color: foilHex }]} numberOfLines={1}>
                {finalAuthor.toUpperCase()}
              </Text>
              <Text style={[styles.foilYearText, { color: foilHex }]}>{finalYear}</Text>
            </View>
          </View>
        </TouchableOpacity>
      ) : (
        <View style={[styles.nativePageCard, { width: pageWidth, height: pageHeight }]}>
          <View style={styles.nativePageHeader}>
            <Text style={styles.nativePageTitle}>
              {activeLeaf ? `Page ${activeLeaf.pageNumber * 2 - 1}` : 'Inner Title Cover'}
            </Text>
            <TouchableOpacity onPress={handleCloseBook}>
              <X size={18} color={COLORS.navy} />
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, padding: 14 }}>
            {activeLeaf ? (
              activeLeaf.content
            ) : (
              <View style={styles.emptyNoticeBox}>
                <GraduationCap size={34} color={COLORS.navy} />
                <Text style={styles.emptyNoticeTitle}>{finalTitle}</Text>
                <Text style={styles.emptyNoticeText}>
                  {finalAuthor} • {finalCollege}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      <View style={styles.nativeControls}>
        {!isOpen ? (
          <TouchableOpacity style={styles.nativeOpenBtn} onPress={handleOpenBook}>
            <BookOpen size={15} color={COLORS.white} />
            <Text style={styles.nativeOpenBtnText}>CLICK TO OPEN</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.nativeNavRow}>
            <TouchableOpacity
              style={[styles.nativeNavBtn, currentPageIndex < 0 && { opacity: 0.45 }]}
              onPress={prevPage}
              disabled={currentPageIndex < 0}
            >
              <ChevronLeft size={16} color={COLORS.navy} />
              <Text style={styles.nativeNavText}>Prev</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nativeNavBtn} onPress={restartBook}>
              <RefreshCcw size={14} color={COLORS.navy} />
              <Text style={styles.nativeNavText}>Read Again</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nativeNavBtn, currentPageIndex >= pages.length - 1 && { opacity: 0.45 }]}
              onPress={nextPage}
              disabled={currentPageIndex >= pages.length - 1}
            >
              <Text style={styles.nativeNavText}>Next</Text>
              <ChevronRight size={16} color={COLORS.navy} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  foilOuterFrame: {
    position: 'absolute',
    left: 26,
    right: 14,
    top: 14,
    bottom: 14,
    borderWidth: 2,
    borderRadius: 4,
    padding: 3,
    zIndex: 3,
  },
  foilInnerFrame: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 2,
    paddingVertical: 12,
    paddingHorizontal: 10,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  foilHeaderSection: {
    alignItems: 'center',
    width: '100%',
  },
  foilCollegeText: {
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.8,
    lineHeight: 14,
  },
  foilUnivText: {
    fontSize: 7,
    fontWeight: '700',
    marginTop: 3,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  crestSealWrap: {
    alignItems: 'center',
    marginVertical: 4,
  },
  sealOuterRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealInnerRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },
  sealStarText: {
    fontSize: 7.5,
    letterSpacing: 2,
    fontWeight: '800',
  },
  foilTitleSection: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 4,
  },
  foilLeadText: {
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 4,
    textAlign: 'center',
  },
  foilProjectTitle: {
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
    lineHeight: 15,
  },
  foilDegreeText: {
    fontSize: 7.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 5,
    textAlign: 'center',
  },
  foilCandidateSection: {
    alignItems: 'center',
    width: '100%',
  },
  foilSubmittedLabel: {
    fontSize: 6.5,
    letterSpacing: 1,
    marginBottom: 3,
    fontWeight: '700',
  },
  foilStudentName: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  foilRollNo: {
    fontSize: 7.5,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  foilBottomSection: {
    width: '100%',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  foilGuideText: {
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  foilYearText: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  brassCorner: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderWidth: 2.5,
    zIndex: 4,
  },
  brassTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 7 },
  brassTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 7 },
  brassBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 7 },
  brassBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 7 },
  renderedPageWrap: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    overflow: 'hidden',
  },
  renderedPageImg: {
    width: '100%',
    height: '100%',
  },
  manuscriptScroll: {
    flex: 1,
  },
  manuscriptInner: {
    padding: 4,
  },
  manuscriptRunningHead: {
    fontSize: 7.5,
    fontWeight: '700',
    color: '#737373',
    borderBottomWidth: 0.5,
    borderBottomColor: '#E5E5E5',
    paddingBottom: 4,
    marginBottom: 8,
  },
  manuscriptTitleBlock: {
    alignItems: 'center',
    marginBottom: 10,
  },
  manuscriptSub: {
    fontSize: 8,
    letterSpacing: 1,
    color: '#737373',
  },
  manuscriptTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#171717',
    textAlign: 'center',
    marginVertical: 4,
  },
  manuscriptAuthor: {
    fontSize: 9.5,
    color: '#525252',
    fontWeight: '600',
  },
  manuscriptBody: {
    fontSize: 10,
    lineHeight: 15,
    color: '#404040',
  },
  emptyNoticeBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 10,
  },
  emptyNoticeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
  },
  emptyNoticeText: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
    textAlign: 'center',
    lineHeight: 17,
  },
  nativeOuter: {
    alignItems: 'center',
    width: '100%',
    paddingVertical: 12,
  },
  nativeCover: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0A0D12',
  },
  nativePageCard: {
    backgroundColor: '#fdfbf7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    overflow: 'hidden',
  },
  nativePageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  nativePageTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  nativeControls: {
    marginTop: 12,
  },
  nativeOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  nativeOpenBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  nativeNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nativeNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  nativeNavText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
});

export default InteractiveBook;
