import { Platform } from 'react-native';

/**
 * Academic Atelier Minimal Design System Tokens
 * Source: DESIGN.md
 */

export const DESIGN_COLORS = {
  surface: '#fafaee',
  surfaceDim: '#dadbcf',
  surfaceBright: '#fafaee',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f4f4e8',
  surfaceContainer: '#eeefe3',
  surfaceContainerHigh: '#e9e9dd',
  surfaceContainerHighest: '#e3e3d8',
  onSurface: '#1a1c15',
  onSurfaceVariant: '#44474d',
  inverseSurface: '#2f3129',
  inverseOnSurface: '#f1f1e6',
  outline: '#75777e',
  outlineVariant: '#c4c6ce',
  surfaceTint: '#4d5f7d',
  primary: '#000615',
  primaryInk: '#0b1f3a',
  onPrimary: '#ffffff',
  primaryContainer: '#0b1f3a',
  onPrimaryContainer: '#7587a7',
  inversePrimary: '#b5c7ea',
  secondary: '#ab3600',
  secondaryBindingOrange: '#ec5e27',
  onSecondary: '#ffffff',
  secondaryContainer: '#fd6a33',
  onSecondaryContainer: '#5d1900',
  tertiary: '#0d0400',
  tertiaryVellum: '#d4a373',
  onTertiary: '#ffffff',
  tertiaryContainer: '#311900',
  onTertiaryContainer: '#aa7e51',
  error: '#ba1a1a',
  onError: '#ffffff',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',
  primaryFixed: '#d6e3ff',
  primaryFixedDim: '#b5c7ea',
  onPrimaryFixed: '#071c36',
  onPrimaryFixedVariant: '#364764',
  secondaryFixed: '#ffdbcf',
  secondaryFixedDim: '#ffb59c',
  onSecondaryFixed: '#390c00',
  onSecondaryFixedVariant: '#822700',
  tertiaryFixed: '#ffdcbd',
  tertiaryFixedDim: '#f0bd8b',
  onTertiaryFixed: '#2c1600',
  onTertiaryFixedVariant: '#623f18',
  background: '#fafaee',
  onBackground: '#1a1c15',
  surfaceVariant: '#e3e3d8',
};

export const COLORS = {
  // Brand Primary & Accent (Academic Atelier Minimal)
  navy: '#0B1F3A',          // Deep Ink Navy: archival ink, primary headers, primary actions
  darkOrange: '#EC5E27',    // Energetic Binding Orange: bookcloth callouts, active focus, conversion CTAs
  orangeLight: '#FFDBCF',   // Secondary fixed warm peach tint
  orangeSubtle: '#FFF5F0',  // Ultra subtle orange tint for soft active states
  vellum: '#D4A373',        // Vellum Kraft: luxury foil accents, paper grade indicators
  vellumLight: '#FFDCBD',   // Tertiary fixed warm vellum
  oceanBlue: '#4D5F7D',     // Surface tint slate
  white: '#FFFFFF',

  // Supporting Clean Backgrounds & Glass Surfaces
  background: '#FAFAEE',    // Neutral Canvas: Archival 100gsm warm off-white cream paper
  surface: '#FFFFFF',       // Card base background
  surfaceGlass: 'rgba(255, 255, 255, 0.85)', // Glassmorphic card surface
  surfaceGlassHigh: 'rgba(255, 255, 255, 0.92)',
  surfaceSubtle: '#EEEFE3', // surface-container
  surfaceHover: '#F4F4E8',  // surface-container-low
  surfaceHigh: '#E9E9DD',   // surface-container-high
  surfaceHighest: '#E3E3D8',// surface-container-highest
  lightBlue: '#D6E3FF',     // primary-fixed soft blue tint

  // Typography
  primaryText: '#0B1F3A',   // Deep Ink Navy for primary headings and text
  secondaryText: '#44474D', // on-surface-variant (archival slate)
  mutedText: '#75777E',     // outline muted label text

  // Status & Feedback
  success: '#16A34A',       // Verified, delivered, in stock
  successBg: '#F0FDF4',
  warning: '#D97706',       // Pending, custom notice
  warningBg: '#FFFBEB',
  error: '#BA1A1A',         // DESIGN.md error
  errorBg: '#FFDAD6',       // error-container

  // Structural & Borders (Crisp Hairline Architecture)
  border: 'rgba(11, 31, 58, 0.08)',     // Hairline low-contrast border
  borderLight: 'rgba(11, 31, 58, 0.05)',// Inner dividers
  borderDark: '#C4C6CE',                // outline-variant
  borderFocus: '#EC5E27',               // Active focus ring
  shadowColor: '#0B1F3A',

  // Foil Stamp Metallics & Accents
  foilGold: '#D4A373',
  foilSilver: '#94A3B8',
  foilCopper: '#EA580C',

  // Harvest / Palette compatibility
  harvestBg: '#FAFAEE',
  harvestGold: '#D4A373',
  harvestAmber: '#F59E0B',
  harvestPeach: '#FFDBCF',
  harvestRose: '#FFDAD6',
  harvestCream: '#EEEFE3',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  // Semantic layout spacing from DESIGN.md
  gutterSm: 16,
  gutter: 24,
  marginMobile: 16,
  margin: 32,
  marginDesktop: 48,
};

export const RADIUS = {
  xs: 4,      // 0.25rem: squircle checkboxes, badges
  sm: 6,      // Small tags, indicators
  md: 8,      // 0.5rem (DEFAULT): input fields, selects, primary buttons
  lg: 16,     // 1rem: glassmorphic cards and containers
  xl: 24,     // 1.5rem: modal overlays, preview viewports
  full: 9999, // Completely rounded pill shapes for chips and status
};

export const FONTS = {
  family: Platform.OS === 'web' 
    ? "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" 
    : 'System',
  regular: Platform.OS === 'web'
    ? "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    : 'System',
  medium: Platform.OS === 'web'
    ? "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    : 'System',
  bold: Platform.OS === 'web'
    ? "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    : 'System',
};

export const SHADOWS = {
  cardResting: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  cardHover: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.09,
    shadowRadius: 24,
    elevation: 4,
  },
  floatingDrawer: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 36,
    elevation: 10,
  },
};

export const GLASS_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.85)',
  borderWidth: 1,
  borderColor: 'rgba(11, 31, 58, 0.08)',
  ...(Platform.OS === 'web' ? {
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
  } as any : {}),
};
