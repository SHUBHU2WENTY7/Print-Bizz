export type PaperSize = 'A4';

export type PaperGSM = '100 GSM Executive';

export type PrintType = 'Black & White' | 'Mixed (B&W + Colour)' | 'Full Colour';

export type PrintSides = 'Double-Sided (Recommended)' | 'Single-Sided';

export type PageSelectionType = 'All Pages' | 'Custom Page Range';

export type BindingType = 
  | 'Rexine Hardbound with Gold Embossing (Standard & Recommended)'
  | 'Golden Embossed Hardcover (Standard)'
  | 'Silver Foil Embossed Hardcover'
  | 'Premium Leatherette Rexine'
  | 'Softcover Perfect Binding'
  | 'Executive Matte Obsidian';

export interface CoverCustomization {
  studentName: string;
  collegeName: string;
  university?: string;
  projectTitle: string;
  degreeBranch: string;
  academicYear: string;
  semester?: string;
  rollNumber: string;
  guideName: string;
  spineText: string;
  coverColor: 'Classic Midnight Black';
  embossingFoil: 'Gold Foil';
  finish: 'Matte Laminated' | 'Gloss Laminated';
  collegeLogo?: string | null;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  state: string;
  city: string;
  pincode?: string;
  college: string;
  collegeAddress: string;
  university: string;
  rollNumber: string;
  seatNumber?: string;
  year?: string;
  semester?: string;
  authProvider?: 'google' | 'otp' | 'google+otp';
  googleEmail?: string;
  googleAvatar?: string | null;
  termsAccepted?: boolean;
  termsAcceptedAt?: string;
  idCardFront?: string | null;
  idCardBack?: string | null;
  isRegistered: boolean;
}

export interface AddOnOption {
  id: string;
  name: string;
  description: string;
  pricePerCopy: number;
  selected: boolean;
}

export interface UploadedDocument {
  id: string;
  name: string;
  size: number; // in bytes
  pageCount: number;
  colorPageCount: number;
  bwPageCount: number;
  uploadedAt: string;
  status: 'uploading' | 'validating' | 'ready' | 'error';
  validationMessage?: string;
  previewPages: string[]; // Mock page titles or previews
  isRealFile?: boolean;
  fileType?: string; // pdf | docx | doc
  dataUrl?: string; // Object URL or Base64 data for real preview
  renderedPages?: string[]; // Rendered image URLs / HTML pages of actual document
  extractedText?: string[]; // Actual page text extracted from PDF or Word
  extractedMetadata?: {
    title?: string;
    studentName?: string;
    collegeName?: string;
    academicYear?: string;
  };
}

export interface BlackBookProduct {
  id: string;
  name: string;
  tagline: string;
  description: string;
  detailedDescription: string;
  category: 'Black Books' | 'Project Books' | 'Thesis Binding' | 'Hardcover Binding' | 'Printing Services' | 'Stationery';
  badge?: string;
  startingPrice: number;
  originalPrice: number;
  basePagesIncluded: number;
  image: string;
  gallery: string[];
  rating: number;
  reviewCount: number;
  specifications: {
    paperSize: string;
    paperOptions: string;
    binding: string;
    turnaround: string;
    estimatedDelivery: string;
    compliance: string;
    manufacturingHub?: string;
    dispatchHub?: string;
  };
  features: string[];
  popularFor: string;
  inStock?: boolean;
}

export interface CustomizationState {
  productId: string;
  paperSize: PaperSize;
  paperGSM: PaperGSM;
  printType: PrintType;
  printSides: PrintSides;
  pageSelection: PageSelectionType;
  customPageRange: string;
  copies: number;
  binding: BindingType;
  cover: CoverCustomization;
  addOns: {
    butterPaperInserts: boolean;
    goldCornerProtectors: boolean;
    ribbonBookmark: boolean;
    cdPocketSleeve: boolean;
    certificateLamination: boolean;
    hardcoverWaterproofing: boolean;
  };
  document?: UploadedDocument;
}

export interface PriceBreakdown {
  basePrice: number;
  paperGsmExtra: number;
  colorPagesCost: number;
  bindingCost: number;
  addOnsCost: number;
  unitPrice: number;
  copies: number;
  subtotal: number;
  deliveryFee: number;
  homeDeliveryCharge?: number;
  gstTax: number;
  total: number;
  discount: number;
}

export interface CartItem {
  id: string;
  product: BlackBookProduct;
  customization: CustomizationState;
  pricing: PriceBreakdown;
  document: UploadedDocument;
  createdAt: string;
}

export type OrderTrackingStageId =
  | 'order_placed'
  | 'payment_confirmed'
  | 'file_verified'
  | 'printing_progress'
  | 'binding_finishing'
  | 'quality_check'
  | 'packed'
  | 'dispatched'
  | 'out_for_delivery'
  | 'delivered';

export interface TrackingStage {
  id: OrderTrackingStageId;
  title: string;
  location: string;
  description: string;
  timestamp?: string;
  status: 'completed' | 'current' | 'upcoming';
}

export interface CustomerAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  area: string;
  city: string;
  pincode: string;
  landmark?: string;
  instructions?: string;
  isDefault: boolean;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. "PB-2026-89421"
  orderDate: string;
  estimatedDeliveryDate: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: CustomerAddress;
  items: CartItem[];
  pricing: PriceBreakdown;
  deliveryType?: 'campus' | 'home';
  paymentMethod: 'Razorpay' | 'UPI' | 'Card' | 'NetBanking' | 'Wallet';
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  transactionId: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  orderStatus: 'Processing' | 'Printing' | 'Binding' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Cancelled';
  barcodeToken: string;
  stages: TrackingStage[];
}

export interface FilterState {
  category: string;
  minPrice: number;
  maxPrice: number;
  paperGSM: string;
  bindingType: string;
  sortBy: 'popular' | 'price_low' | 'price_high' | 'rating' | 'fastest';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type: 'order' | 'offer' | 'info';
  linkScreen?: string;
}
