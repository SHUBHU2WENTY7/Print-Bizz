import { create } from 'zustand';
import { 
  BlackBookProduct, 
  CartItem, 
  CustomizationState, 
  CustomerAddress, 
  FilterState, 
  Order, 
  UploadedDocument, 
  PriceBreakdown,
  AppNotification,
  UserProfile
} from '../types';
import { BLACK_BOOK_PRODUCTS, INITIAL_CUSTOMIZATION } from '../constants/products';
import { calculatePrice, HOME_DELIVERY_EXTRA_CHARGE } from '../services/pricingService';
import { api, INITIAL_TRACKING_STAGES } from '../services/apiService';
import { dbService } from '../services/databaseService';
import { signOutSupabase } from '../services/authService';

export type ScreenName = 
  | 'home'
  | 'auth_onboarding'
  | 'product_details'
  | 'customize'
  | 'document_upload'
  | 'book_preview'
  | 'document_preview'
  | 'cart'
  | 'checkout'
  | 'razorpay_payment'
  | 'order_confirmation'
  | 'my_orders'
  | 'order_details'
  | 'wishlist'
  | 'notifications'
  | 'profile'
  | 'saved_addresses'
  | 'my_documents'
  | 'support'
  | 'search';

export interface PendingCheckoutData {
  paymentMethod: Order['paymentMethod'];
  paymentMode?: 'upi' | 'all';
  deliveryType: 'campus' | 'home';
  deliverySpeed: 'standard' | 'express';
  deliveryInstructions: string;
  subtotal: number;
  baseDeliveryFee: number;
  homeDeliveryCharge: number;
  deliveryFee: number;
  gstTax: number;
  grandTotal: number;
}

interface AppStore {
  // Navigation
  currentScreen: ScreenName;
  screenHistory: ScreenName[];
  navigateTo: (screen: ScreenName) => void;
  goBack: () => void;

  // Selected Product & Customization
  selectedProduct: BlackBookProduct;
  selectProduct: (productId: string) => void;
  customization: CustomizationState;
  updateCustomization: (updater: Partial<CustomizationState> | ((prev: CustomizationState) => Partial<CustomizationState>)) => void;
  resetCustomization: () => void;

  // Document Upload
  uploadedDocument: UploadedDocument | null;
  setUploadedDocument: (doc: UploadedDocument | null, rawFile?: File) => void;
  isUploading: boolean;
  setIsUploading: (val: boolean) => void;

  // User Documents Library
  userDocuments: UploadedDocument[];
  addUserDocument: (doc: UploadedDocument, rawFile?: File) => void;
  removeUserDocument: (docId: string) => void;

  // Dynamic Pricing for current customization
  currentPrice: PriceBreakdown;
  recalculatePrice: () => void;

  // Cart
  cart: CartItem[];
  addToCart: () => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  cartTotalCount: () => number;
  editCartItem: (itemId: string) => void;
  updateCartItemCustomization: (itemId: string, updatedCust: Partial<CustomizationState>) => void;

  // Addresses
  addresses: CustomerAddress[];
  selectedAddressId: string;
  setSelectedAddressId: (id: string) => void;
  addAddress: (addr: Omit<CustomerAddress, 'id'>) => void;
  updateAddress: (id: string, addr: Partial<CustomerAddress>) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;

  // Orders & Tracking
  orders: Order[];
  activeOrder: Order | null;
  selectedOrder: Order | null;
  pendingCheckout: PendingCheckoutData | null;
  setPendingCheckout: (data: PendingCheckoutData | null) => void;
  setActiveOrder: (order: Order | null) => void;
  selectOrder: (orderId: string) => void;
  placeOrder: (
    paymentMethod: Order['paymentMethod'],
    deliveryInstructions?: string,
    options?: {
      deliveryType?: 'campus' | 'home';
      deliverySpeed?: 'standard' | 'express';
      razorpayPaymentId?: string;
      razorpayOrderId?: string;
      razorpaySignature?: string;
    }
  ) => Promise<Order>;

  // Filter Modal & Filters
  isFilterModalVisible: boolean;
  openFilterModal: () => void;
  closeFilterModal: () => void;
  filterState: FilterState;
  setFilterState: (updater: Partial<FilterState>) => void;
  resetFilters: () => void;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  recentSearches: string[];
  addRecentSearch: (query: string) => void;

  // Notifications
  notifications: AppNotification[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;

  // Profile & Onboarding & Cloud Sync
  userProfile: UserProfile;
  registerUser: (profile: UserProfile) => void;
  updateUserProfile: (profile: Partial<UserProfile>) => void;
  hydrateFromSupabase: (authUser?: {
    id: string;
    email?: string | null;
    phone?: string | null;
    name?: string | null;
    avatar?: string | null;
    provider?: string | null;
  }) => Promise<void>;
  logoutUser: () => Promise<void>;

  // Wishlist
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  addToWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
}

const defaultCustomization: CustomizationState = {
  productId: 'deluxe-black-book',
  paperSize: 'A4',
  paperGSM: '100 GSM Executive',
  printType: 'Black & White',
  printSides: 'Double-Sided (Recommended)',
  pageSelection: 'All Pages',
  customPageRange: '1-80',
  copies: 1,
  binding: 'Rexine Hardbound with Gold Embossing (Standard & Recommended)',
  cover: { ...INITIAL_CUSTOMIZATION.cover },
  addOns: { ...INITIAL_CUSTOMIZATION.addOns },
};

const defaultFilters: FilterState = {
  category: 'All',
  minPrice: 99,
  maxPrice: 800,
  paperGSM: 'All GSM',
  bindingType: 'All Bindings',
  sortBy: 'popular',
};

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Order Dispatched',
    message: 'Your thesis order PB-2026-90412 is on track for delivery.',
    date: '2 hours ago',
    read: false,
    type: 'order',
    linkScreen: 'my_orders',
  },
  {
    id: 'notif-2',
    title: 'Final Year Project Discount',
    message: 'Get 15% off when ordering 3 or more copies for your committee members.',
    date: '1 day ago',
    read: false,
    type: 'offer',
    linkScreen: 'home',
  },
  {
    id: 'notif-3',
    title: 'Preflight Guidelines Updated',
    message: 'Check out the new margin clearing helper for Mumbai University & SPPU.',
    date: '3 days ago',
    read: true,
    type: 'info',
    linkScreen: 'support',
  },
];

export const useAppStore = create<AppStore>((set, get) => ({
  // Navigation
  currentScreen: 'home',
  screenHistory: ['home'],
  navigateTo: (screen) => {
    set((state) => {
      // Don't duplicate consecutive screen
      if (state.currentScreen === screen) return state;
      return {
        currentScreen: screen,
        screenHistory: [...state.screenHistory, screen],
      };
    });
  },
  goBack: () => {
    set((state) => {
      if (state.screenHistory.length <= 1) {
        return { currentScreen: 'home', screenHistory: ['home'] };
      }
      const newHistory = state.screenHistory.slice(0, -1);
      const prevScreen = newHistory[newHistory.length - 1];
      return {
        currentScreen: prevScreen,
        screenHistory: newHistory,
      };
    });
  },

  // Selected Product
  selectedProduct: BLACK_BOOK_PRODUCTS[0],
  selectProduct: (productId) => {
    const prod = BLACK_BOOK_PRODUCTS.find((p) => p.id === productId) || BLACK_BOOK_PRODUCTS[0];
    set((state) => {
      const updatedCust = {
        ...state.customization,
        productId: prod.id,
      };
      return {
        selectedProduct: prod,
        customization: updatedCust,
        currentPrice: calculatePrice(updatedCust, state.uploadedDocument?.pageCount),
      };
    });
  },

  // Customization
  customization: defaultCustomization,
  updateCustomization: (updater) => {
    set((state) => {
      const updated = typeof updater === 'function' ? updater(state.customization) : updater;
      const merged = { ...state.customization, ...updated };
      return {
        customization: merged,
        currentPrice: calculatePrice(merged, state.uploadedDocument?.pageCount),
      };
    });
  },
  resetCustomization: () => {
    set((state) => {
      const base = { ...defaultCustomization, productId: state.selectedProduct.id };
      return {
        customization: base,
        currentPrice: calculatePrice(base, state.uploadedDocument?.pageCount),
      };
    });
  },

  // Document Upload
  uploadedDocument: null,
  setUploadedDocument: (doc, rawFile) => {
    set((state) => {
      const updatedCust = {
        ...state.customization,
        document: doc || undefined,
      };
      const updatedDocs = doc && !state.userDocuments.some(d => d.id === doc.id) 
        ? [doc, ...state.userDocuments] 
        : state.userDocuments;
      return {
        uploadedDocument: doc,
        userDocuments: updatedDocs,
        customization: updatedCust,
        currentPrice: calculatePrice(updatedCust, doc?.pageCount),
      };
    });

    if (doc && doc.isRealFile) {
      dbService.saveDocument(doc, rawFile).then((savedDoc) => {
        if (!savedDoc) return;
        set((s) => ({
          uploadedDocument: s.uploadedDocument?.id === doc.id ? savedDoc : s.uploadedDocument,
          userDocuments: s.userDocuments.map((d) => (d.id === doc.id ? savedDoc : d)),
          customization:
            s.customization.document?.id === doc.id
              ? { ...s.customization, document: savedDoc }
              : s.customization,
        }));
      }).catch(() => {});
    }
  },
  isUploading: false,
  setIsUploading: (val) => set({ isUploading: val }),

  // User Documents Library
  userDocuments: [],
  addUserDocument: (doc, rawFile) => {
    set((state) => ({
      userDocuments: [doc, ...state.userDocuments.filter(d => d.id !== doc.id)],
    }));
    if (doc.isRealFile) {
      dbService.saveDocument(doc, rawFile).then((savedDoc) => {
        if (!savedDoc) return;
        set((s) => ({
          userDocuments: s.userDocuments.map((d) => (d.id === doc.id ? savedDoc : d)),
        }));
      }).catch(() => {});
    }
  },
  removeUserDocument: (docId) => {
    set((state) => ({
      userDocuments: state.userDocuments.filter(d => d.id !== docId),
      uploadedDocument: state.uploadedDocument?.id === docId ? null : state.uploadedDocument,
    }));
    dbService.deleteDocument(docId).catch(() => {});
  },

  // Pricing
  currentPrice: calculatePrice(defaultCustomization, 80),
  recalculatePrice: () => {
    const state = get();
    set({
      currentPrice: calculatePrice(state.customization, state.uploadedDocument?.pageCount),
    });
  },

  // Cart
  cart: [],
  addToCart: () => {
    const state = get();
    // Honest document status: if uploaded, attach real document; otherwise mark as pending upload
    const doc: UploadedDocument = state.uploadedDocument || {
      id: 'doc_pending_' + Date.now().toString(36),
      name: 'Document to be uploaded',
      size: 0,
      pageCount: state.selectedProduct.basePagesIncluded,
      colorPageCount: 0,
      bwPageCount: state.selectedProduct.basePagesIncluded,
      uploadedAt: 'Pending',
      status: 'uploading',
      validationMessage: 'Please upload your PDF or Word document before or after checkout',
      previewPages: ['Cover'],
      isRealFile: false,
    };

    const newItem: CartItem = {
      id: 'cart_' + Date.now().toString(36),
      product: state.selectedProduct,
      customization: { ...state.customization, document: doc },
      pricing: { ...state.currentPrice },
      document: doc,
      createdAt: new Date().toLocaleTimeString(),
    };

    set((s) => ({
      cart: [newItem, ...s.cart],
      currentScreen: 'cart',
      screenHistory: [...s.screenHistory, 'cart'],
    }));

    dbService.addCartItem(newItem).then((dbId) => {
      if (!dbId) return;
      set((s) => ({
        cart: s.cart.map((c) => (c.id === newItem.id ? { ...c, id: dbId } : c)),
      }));
    }).catch(() => {});
  },
  updateCartQuantity: (itemId, delta) => {
    let updatedTarget: CartItem | null = null;
    set((state) => {
      const updatedCart = state.cart.map((item) => {
        if (item.id === itemId) {
          const newCopies = Math.max(1, item.customization.copies + delta);
          const updatedCustomization = { ...item.customization, copies: newCopies };
          const updatedPricing = calculatePrice(updatedCustomization, item.document.pageCount);
          updatedTarget = {
            ...item,
            customization: updatedCustomization,
            pricing: updatedPricing,
          };
          return updatedTarget;
        }
        return item;
      });
      return { cart: updatedCart };
    });
    if (updatedTarget) dbService.updateCartItem(updatedTarget).catch(() => {});
  },
  removeFromCart: (itemId) => {
    set((state) => ({
      cart: state.cart.filter((item) => item.id !== itemId),
    }));
    dbService.removeCartItem(itemId).catch(() => {});
  },
  clearCart: () => {
    set({ cart: [] });
    dbService.clearCart().catch(() => {});
  },
  cartTotalCount: () => {
    const state = get();
    return state.cart.reduce((sum, item) => sum + (item.customization.copies || 1), 0);
  },
  editCartItem: (itemId) => {
    const state = get();
    const item = state.cart.find((c) => c.id === itemId);
    if (item) {
      set({
        selectedProduct: item.product,
        customization: { ...item.customization },
        uploadedDocument: item.document.isRealFile ? item.document : null,
        currentPrice: { ...item.pricing },
        currentScreen: 'customize',
        screenHistory: [...state.screenHistory, 'customize'],
      });
    }
  },
  updateCartItemCustomization: (itemId, updatedCust) => {
    let updatedTarget: CartItem | null = null;
    set((state) => {
      const updatedCart = state.cart.map((item) => {
        if (item.id === itemId) {
          const mergedCover = updatedCust.cover
            ? { ...item.customization.cover, ...updatedCust.cover }
            : item.customization.cover;
          const mergedAddOns = updatedCust.addOns
            ? { ...item.customization.addOns, ...updatedCust.addOns }
            : item.customization.addOns;

          const mergedCust: CustomizationState = {
            ...item.customization,
            ...updatedCust,
            cover: mergedCover,
            addOns: mergedAddOns,
          };

          const newPricing = calculatePrice(mergedCust, item.document?.pageCount);
          updatedTarget = {
            ...item,
            customization: mergedCust,
            pricing: newPricing,
          };
          return updatedTarget;
        }
        return item;
      });
      return { cart: updatedCart };
    });
    if (updatedTarget) dbService.updateCartItem(updatedTarget).catch(() => {});
  },

  // Addresses
  addresses: [],
  selectedAddressId: '',
  setSelectedAddressId: (id) => set({ selectedAddressId: id }),
  addAddress: (addr) => {
    const tempId = 'addr_' + Date.now();
    const newAddr: CustomerAddress = {
      ...addr,
      id: tempId,
    };
    set((state) => ({
      addresses: [newAddr, ...state.addresses],
      selectedAddressId: newAddr.id,
    }));
    dbService.createAddress(addr).then((saved) => {
      if (!saved) return;
      set((s) => ({
        addresses: s.addresses.map((a) => (a.id === tempId ? saved : a)),
        selectedAddressId: s.selectedAddressId === tempId ? saved.id : s.selectedAddressId,
      }));
    }).catch(() => {});
  },
  updateAddress: (id, updatedFields) => {
    set((state) => ({
      addresses: state.addresses.map((a) => (a.id === id ? { ...a, ...updatedFields } : a)),
    }));
    dbService.updateAddress(id, updatedFields).catch(() => {});
  },
  deleteAddress: (id) => {
    set((state) => {
      const filtered = state.addresses.filter((a) => a.id !== id);
      return {
        addresses: filtered,
        selectedAddressId: state.selectedAddressId === id ? (filtered[0]?.id || '') : state.selectedAddressId,
      };
    });
    dbService.deleteAddress(id).catch(() => {});
  },
  setDefaultAddress: (id) => {
    set((state) => ({
      addresses: state.addresses.map((a) => ({
        ...a,
        isDefault: a.id === id,
      })),
      selectedAddressId: id,
    }));
    dbService.setDefaultAddress(id).catch(() => {});
  },

  // Orders
  orders: [],
  activeOrder: null,
  selectedOrder: null,
  pendingCheckout: null,
  setPendingCheckout: (data) => set({ pendingCheckout: data }),
  setActiveOrder: (order) => set({ activeOrder: order }),
  selectOrder: (orderId) => {
    const found = get().orders.find((o) => o.id === orderId || o.orderNumber === orderId);
    if (found) {
      set((state) => ({
        selectedOrder: found,
        currentScreen: 'order_details',
        screenHistory: [...state.screenHistory, 'order_details'],
      }));
    }
  },
  placeOrder: async (paymentMethod, deliveryInstructions, options) => {
    const state = get();
    const rzpPayId = options?.razorpayPaymentId?.trim();
    if (!rzpPayId) {
      throw new Error('Order cannot be completed without a verified Razorpay payment ID.');
    }

    const selectedAddr = state.addresses.find((a) => a.id === state.selectedAddressId);
    const deliveryType =
      options?.deliveryType ||
      (selectedAddr?.label?.toLowerCase().includes('home') ? 'home' : 'campus');

    const address =
      deliveryType === 'home'
        ? state.addresses.find((a) => a.id === state.selectedAddressId && a.label.toLowerCase().includes('home')) ||
          state.addresses.find((a) => a.label.toLowerCase().includes('home'))
        : selectedAddr || state.addresses[0];

    if (deliveryType === 'home' && !address) {
      throw new Error('A saved Home address is required for Home Delivery.');
    }

    const deliverySpeed = options?.deliverySpeed || 'standard';
    
    let aggSubtotal = 0;
    let aggGst = 0;

    state.cart.forEach((item) => {
      aggSubtotal += item.pricing.subtotal;
      aggGst += item.pricing.gstTax;
    });

    const baseDelivery = deliverySpeed === 'express' ? 99 : (aggSubtotal >= 699 ? 0 : 49);
    const homeDeliveryCharge = deliveryType === 'home' ? HOME_DELIVERY_EXTRA_CHARGE : 0;
    const aggDelivery = baseDelivery + homeDeliveryCharge;
    const aggTotal = aggSubtotal + aggDelivery + aggGst;

    const orderNum = 'PB-2026-' + Math.floor(10000 + Math.random() * 90000);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const estDelivery = new Date(Date.now() + (deliverySpeed === 'express' ? 2 : 4) * 24 * 60 * 60 * 1000).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' (Estimated Delivery)';
    const rzpOrderId = options?.razorpayOrderId;

    const fallbackAddress: CustomerAddress = address || {
      id: 'addr_default_' + Date.now(),
      label: deliveryType === 'home' ? 'Home' : 'College Campus',
      recipientName: state.userProfile.name || 'Student',
      phone: state.userProfile.phone || '',
      line1: state.userProfile.college || 'Campus Address',
      area: state.userProfile.collegeAddress || state.userProfile.city || '',
      city: state.userProfile.city || 'Mumbai',
      pincode: state.userProfile.pincode || '400019',
      isDefault: true,
    };

    const newOrder: Order = {
      id: 'order_' + Date.now(),
      orderNumber: orderNum,
      orderDate: `${dateStr}, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      estimatedDeliveryDate: estDelivery,
      customerName: state.userProfile.name,
      customerPhone: state.userProfile.phone,
      customerEmail: state.userProfile.email,
      address: {
        ...fallbackAddress,
        instructions: deliveryInstructions || fallbackAddress.instructions,
      },
      items: [...state.cart],
      pricing: {
        basePrice: aggSubtotal,
        paperGsmExtra: 0,
        colorPagesCost: 0,
        bindingCost: 0,
        addOnsCost: 0,
        unitPrice: aggSubtotal,
        copies: state.cartTotalCount(),
        subtotal: aggSubtotal,
        deliveryFee: aggDelivery,
        homeDeliveryCharge,
        gstTax: aggGst,
        total: aggTotal,
        discount: 0,
      },
      deliveryType,
      paymentMethod,
      paymentStatus: 'PAID',
      transactionId: rzpPayId,
      razorpayPaymentId: rzpPayId,
      razorpayOrderId: rzpOrderId,
      orderStatus: 'Processing',
      barcodeToken: api.generateOrderVerificationToken(orderNum),
      stages: INITIAL_TRACKING_STAGES,
    };

    set((s) => ({
      orders: [newOrder, ...s.orders],
      activeOrder: newOrder,
      selectedOrder: newOrder,
      pendingCheckout: null,
      cart: [],
      currentScreen: 'order_confirmation',
      screenHistory: [...s.screenHistory, 'order_confirmation'],
    }));

    const persistedOrder = await dbService.createOrder(newOrder, {
      deliverySpeed,
      deliveryInstructions,
      razorpaySignature: options?.razorpaySignature,
    }).catch(() => null);

    if (persistedOrder) {
      set((s) => ({
        orders: s.orders.map((o) => (o.id === newOrder.id ? persistedOrder : o)),
        activeOrder: s.activeOrder?.id === newOrder.id ? persistedOrder : s.activeOrder,
        selectedOrder: s.selectedOrder?.id === newOrder.id ? persistedOrder : s.selectedOrder,
      }));
      return persistedOrder;
    }

    return newOrder;
  },

  // Filters
  isFilterModalVisible: false,
  openFilterModal: () => set({ isFilterModalVisible: true }),
  closeFilterModal: () => set({ isFilterModalVisible: false }),
  filterState: defaultFilters,
  setFilterState: (updater) => {
    set((state) => ({
      filterState: { ...state.filterState, ...updater },
    }));
  },
  resetFilters: () => set({ filterState: defaultFilters }),

  // Search
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),
  recentSearches: ['Black Book', 'PhD Thesis (Coming Soon)', 'Gold Foil Embossed', 'A4 Bond Paper', 'Executive Deluxe'],
  addRecentSearch: (query) => {
    if (!query.trim()) return;
    set((state) => ({
      recentSearches: [query, ...state.recentSearches.filter((q) => q !== query)].slice(0, 8),
    }));
  },

  // Notifications
  notifications: INITIAL_NOTIFICATIONS,
  markNotificationAsRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    dbService.markNotificationRead(id).catch(() => {});
  },
  markAllNotificationsAsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
    dbService.markAllNotificationsRead().catch(() => {});
  },
  deleteNotification: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
    dbService.deleteNotification(id).catch(() => {});
  },

  // User Profile
  userProfile: {
    name: '',
    email: '',
    phone: '',
    state: '',
    city: '',
    pincode: '',
    college: '',
    collegeAddress: '',
    university: '',
    rollNumber: '',
    seatNumber: '',
    year: '',
    semester: '',
    authProvider: undefined,
    googleEmail: '',
    googleAvatar: null,
    termsAccepted: false,
    termsAcceptedAt: '',
    idCardFront: null,
    idCardBack: null,
    isRegistered: false,
  },
  registerUser: (profile) => {
    const tempCampusId = 'addr_campus_' + Date.now();
    const campusAddressData: Omit<CustomerAddress, 'id'> = {
      label: 'College Campus',
      recipientName: profile.name,
      phone: profile.phone,
      line1: profile.college,
      area: profile.collegeAddress || profile.city,
      city: profile.city,
      pincode: profile.pincode || '400019',
      isDefault: true,
      instructions: 'Deliver to Department Security or Student Reception Desk',
    };

    set((state) => {
      const campusAddress: CustomerAddress = {
        ...campusAddressData,
        id: tempCampusId,
      };

      const updatedAddresses = [
        campusAddress,
        ...state.addresses.filter((a) => a.label !== 'College Campus').map((a) => ({ ...a, isDefault: false })),
      ];

      const updatedCover = {
        ...state.customization.cover,
        studentName: profile.name,
        collegeName: profile.college,
        university: profile.university,
        rollNumber: profile.rollNumber || profile.seatNumber || '',
        academicYear: profile.year || state.customization.cover.academicYear,
        semester: profile.semester || state.customization.cover.semester,
        coverColor: 'Classic Midnight Black' as const,
        embossingFoil: 'Gold Foil' as const,
      };

      return {
        userProfile: { ...profile, isRegistered: true },
        addresses: updatedAddresses,
        selectedAddressId: campusAddress.id,
        customization: {
          ...state.customization,
          cover: updatedCover,
        },
        currentScreen: 'home',
        screenHistory: ['home'],
      };
    });

    dbService.saveProfile({ ...profile, isRegistered: true }).catch(() => {});
    dbService.createAddress(campusAddressData).then((saved) => {
      if (!saved) return;
      set((s) => ({
        addresses: s.addresses.map((a) => (a.id === tempCampusId ? saved : a)),
        selectedAddressId: s.selectedAddressId === tempCampusId ? saved.id : s.selectedAddressId,
      }));
    }).catch(() => {});
  },
  updateUserProfile: (profile) => {
    set((state) => ({
      userProfile: { ...state.userProfile, ...profile },
    }));
    dbService.saveProfile(profile).catch(() => {});
  },
  hydrateFromSupabase: async (authUser) => {
    const workspace = await dbService.loadFullUserWorkspace().catch(() => null);
    if (!workspace) {
      if (authUser) {
        set((state) => ({
          userProfile: {
            ...state.userProfile,
            name: state.userProfile.name || authUser.name || '',
            email: state.userProfile.email || authUser.email || '',
            phone: state.userProfile.phone || authUser.phone || '',
            googleEmail: authUser.provider === 'google' ? (authUser.email || '') : state.userProfile.googleEmail,
            googleAvatar: authUser.avatar || state.userProfile.googleAvatar,
            authProvider: (authUser.provider === 'google' ? 'google' : 'otp') as UserProfile['authProvider'],
          },
        }));
      }
      return;
    }

    set((state) => {
      const dbProf = workspace.profile;
      const mergedProfile: UserProfile = {
        ...state.userProfile,
        ...(dbProf || {}),
        name: dbProf?.name || authUser?.name || state.userProfile.name,
        email: dbProf?.email || authUser?.email || state.userProfile.email,
        phone: dbProf?.phone || authUser?.phone || state.userProfile.phone,
        googleEmail:
          dbProf?.googleEmail ||
          (authUser?.provider === 'google' ? authUser.email || '' : '') ||
          state.userProfile.googleEmail,
        googleAvatar: dbProf?.googleAvatar || authUser?.avatar || state.userProfile.googleAvatar,
        authProvider:
          dbProf?.authProvider ||
          (authUser?.provider === 'google' ? 'google' : 'otp'),
      };

      const defaultAddr =
        workspace.addresses.find((a) => a.isDefault) || workspace.addresses[0];

      const updatedCover = mergedProfile.isRegistered
        ? {
            ...state.customization.cover,
            studentName: mergedProfile.name || state.customization.cover.studentName,
            collegeName: mergedProfile.college || state.customization.cover.collegeName,
            university: mergedProfile.university || state.customization.cover.university,
            rollNumber: mergedProfile.rollNumber || mergedProfile.seatNumber || state.customization.cover.rollNumber,
            academicYear: mergedProfile.year || state.customization.cover.academicYear,
            semester: mergedProfile.semester || state.customization.cover.semester,
          }
        : state.customization.cover;

      return {
        userProfile: mergedProfile,
        addresses: workspace.addresses.length > 0 ? workspace.addresses : state.addresses,
        selectedAddressId: defaultAddr?.id || state.selectedAddressId,
        userDocuments: workspace.documents.length > 0 ? workspace.documents : state.userDocuments,
        cart: workspace.cart.length > 0 ? workspace.cart : state.cart,
        orders: workspace.orders.length > 0 ? workspace.orders : state.orders,
        wishlist: workspace.wishlist.length > 0 ? workspace.wishlist : state.wishlist,
        notifications: workspace.notifications.length > 0 ? workspace.notifications : state.notifications,
        customization: {
          ...state.customization,
          cover: updatedCover,
        },
        currentScreen:
          !mergedProfile.isRegistered && state.currentScreen === 'auth_onboarding'
            ? 'auth_onboarding'
            : state.currentScreen,
      };
    });
  },
  logoutUser: async () => {
    await signOutSupabase().catch(() => {});
    set({
      userProfile: {
        name: '',
        email: '',
        phone: '',
        state: '',
        city: '',
        pincode: '',
        college: '',
        collegeAddress: '',
        university: '',
        rollNumber: '',
        seatNumber: '',
        year: '',
        semester: '',
        authProvider: undefined,
        googleEmail: '',
        googleAvatar: null,
        termsAccepted: false,
        termsAcceptedAt: '',
        idCardFront: null,
        idCardBack: null,
        isRegistered: false,
      },
      addresses: [],
      selectedAddressId: '',
      cart: [],
      orders: [],
      activeOrder: null,
      selectedOrder: null,
      userDocuments: [],
      uploadedDocument: null,
      wishlist: [],
      notifications: INITIAL_NOTIFICATIONS,
      currentScreen: 'auth_onboarding',
      screenHistory: ['auth_onboarding'],
    });
  },

  // Wishlist
  wishlist: [],
  toggleWishlist: (productId) => {
    const exists = get().wishlist.includes(productId);
    set((state) => ({
      wishlist: exists ? state.wishlist.filter((id) => id !== productId) : [...state.wishlist, productId],
    }));
    dbService.setWishlist(productId, !exists).catch(() => {});
  },
  addToWishlist: (productId) => {
    set((state) => ({
      wishlist: state.wishlist.includes(productId) ? state.wishlist : [...state.wishlist, productId],
    }));
    dbService.setWishlist(productId, true).catch(() => {});
  },
  removeFromWishlist: (productId) => {
    set((state) => ({
      wishlist: state.wishlist.filter((id) => id !== productId),
    }));
    dbService.setWishlist(productId, false).catch(() => {});
  },
  isWishlisted: (productId) => {
    return get().wishlist.includes(productId);
  },
}));
