import { supabase, isSupabaseConfigured, getAuthenticatedUserId } from '../lib/supabase';
import {
  AppNotification,
  BlackBookProduct,
  CartItem,
  CustomerAddress,
  Order,
  UploadedDocument,
  UserProfile,
} from '../types';

function isUuid(val?: string | null): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

function mapDbProfileToApp(row: any): UserProfile {
  return {
    name: row.name || '',
    email: row.email || '',
    phone: row.phone || '',
    state: row.state || '',
    city: row.city || '',
    pincode: row.pincode || '',
    college: row.college || '',
    collegeAddress: row.college_address || '',
    university: row.university || '',
    rollNumber: row.roll_number || '',
    seatNumber: row.seat_number || row.roll_number || '',
    year: row.year || '',
    semester: row.semester || '',
    authProvider: row.auth_provider || undefined,
    googleEmail: row.google_email || '',
    googleAvatar: row.google_avatar || null,
    termsAccepted: Boolean(row.terms_accepted),
    termsAcceptedAt: row.terms_accepted_at || '',
    idCardFront: row.id_card_front || null,
    idCardBack: row.id_card_back || null,
    isRegistered: Boolean(row.is_registered),
  };
}

function mapDbAddressToApp(row: any): CustomerAddress {
  return {
    id: row.id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    area: row.area || '',
    city: row.city,
    pincode: row.pincode,
    landmark: row.landmark || undefined,
    instructions: row.instructions || undefined,
    isDefault: Boolean(row.is_default),
  };
}

function mapDbDocumentToApp(row: any): UploadedDocument {
  return {
    id: row.id,
    name: row.name,
    size: Number(row.size_bytes || 0),
    pageCount: Number(row.page_count || 1),
    colorPageCount: Number(row.color_page_count || 0),
    bwPageCount: Number(row.bw_page_count || 1),
    uploadedAt: row.uploaded_at
      ? new Date(row.uploaded_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'Recently',
    status: row.status || 'ready',
    validationMessage: row.validation_message || undefined,
    previewPages: Array.isArray(row.preview_pages) ? row.preview_pages : [],
    isRealFile: Boolean(row.is_real_file),
    fileType: row.file_type || 'pdf',
    dataUrl: row.data_url || undefined,
    extractedText: Array.isArray(row.extracted_text) ? row.extracted_text : undefined,
    extractedMetadata: row.extracted_metadata || undefined,
  };
}

function mapDbOrderToApp(row: any): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    orderDate: row.order_date_label || new Date(row.created_at).toLocaleString(),
    estimatedDeliveryDate: row.estimated_delivery_date || '',
    customerName: row.customer_name,
    customerPhone: row.customer_phone || '',
    customerEmail: row.customer_email || '',
    address: row.address_snapshot,
    items: Array.isArray(row.items_snapshot) ? row.items_snapshot : [],
    pricing: row.pricing,
    deliveryType: row.delivery_type || 'campus',
    paymentMethod: row.payment_method || 'Razorpay',
    paymentStatus: row.payment_status || 'PAID',
    transactionId: row.transaction_id || row.razorpay_payment_id || '',
    razorpayPaymentId: row.razorpay_payment_id || undefined,
    razorpayOrderId: row.razorpay_order_id || undefined,
    orderStatus: row.order_status || 'Processing',
    barcodeToken: row.barcode_token,
    stages: Array.isArray(row.stages) ? row.stages : [],
  };
}

async function uploadDataUrlIfNeeded(
  bucket: 'student-id-cards',
  userId: string,
  fileName: string,
  value?: string | null
): Promise<string | null> {
  if (!value) return null;
  if (!supabase || !value.startsWith('data:')) return value;

  try {
    const res = await fetch(value);
    const blob = await res.blob();
    const ext = blob.type.split('/')[1] || 'png';
    const path = `${userId}/${fileName}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType: blob.type || 'image/png',
      upsert: true,
    });
    if (error) return value;
    const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 365);
    return signed?.signedUrl || value;
  } catch {
    return value;
  }
}

export const dbService = {
  async loadFullUserWorkspace(): Promise<{
    profile: UserProfile | null;
    addresses: CustomerAddress[];
    documents: UploadedDocument[];
    cart: CartItem[];
    orders: Order[];
    wishlist: string[];
    notifications: AppNotification[];
  } | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    const [
      profileRes,
      addrRes,
      docsRes,
      cartRes,
      ordersRes,
      wishRes,
      notifRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('addresses').select('*').eq('user_id', userId).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('documents').select('*').eq('user_id', userId).order('uploaded_at', { ascending: false }),
      supabase.from('cart_items').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('orders').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('wishlists').select('product_id').eq('user_id', userId),
      supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    ]);

    const cart: CartItem[] = (cartRes.data || []).map((row: any) => ({
      id: row.id,
      product: row.product_snapshot,
      customization: row.customization,
      pricing: row.pricing,
      document: row.document_snapshot,
      createdAt: new Date(row.created_at).toLocaleTimeString(),
    }));

    const notifications: AppNotification[] = (notifRes.data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      date: new Date(row.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      read: Boolean(row.read),
      type: row.type || 'info',
      linkScreen: row.link_screen || undefined,
    }));

    return {
      profile: profileRes.data ? mapDbProfileToApp(profileRes.data) : null,
      addresses: (addrRes.data || []).map(mapDbAddressToApp),
      documents: (docsRes.data || []).map(mapDbDocumentToApp),
      cart,
      orders: (ordersRes.data || []).map(mapDbOrderToApp),
      wishlist: (wishRes.data || []).map((w: any) => w.product_id),
      notifications,
    };
  },

  async saveProfile(profile: Partial<UserProfile>): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;

    const frontUrl =
      profile.idCardFront !== undefined
        ? await uploadDataUrlIfNeeded('student-id-cards', userId, 'id_front', profile.idCardFront)
        : undefined;
    const backUrl =
      profile.idCardBack !== undefined
        ? await uploadDataUrlIfNeeded('student-id-cards', userId, 'id_back', profile.idCardBack)
        : undefined;

    const payload: Record<string, any> = { id: userId };
    if (profile.name !== undefined) payload.name = profile.name;
    if (profile.email !== undefined) payload.email = profile.email;
    if (profile.phone !== undefined) payload.phone = profile.phone;
    if (profile.state !== undefined) payload.state = profile.state;
    if (profile.city !== undefined) payload.city = profile.city;
    if (profile.pincode !== undefined) payload.pincode = profile.pincode;
    if (profile.college !== undefined) payload.college = profile.college;
    if (profile.collegeAddress !== undefined) payload.college_address = profile.collegeAddress;
    if (profile.university !== undefined) payload.university = profile.university;
    if (profile.rollNumber !== undefined) payload.roll_number = profile.rollNumber;
    if (profile.seatNumber !== undefined) payload.seat_number = profile.seatNumber;
    if (profile.year !== undefined) payload.year = profile.year;
    if (profile.semester !== undefined) payload.semester = profile.semester;
    if (profile.authProvider !== undefined) payload.auth_provider = profile.authProvider;
    if (profile.googleEmail !== undefined) payload.google_email = profile.googleEmail;
    if (profile.googleAvatar !== undefined) payload.google_avatar = profile.googleAvatar;
    if (profile.termsAccepted !== undefined) payload.terms_accepted = profile.termsAccepted;
    if (profile.termsAcceptedAt !== undefined) payload.terms_accepted_at = profile.termsAcceptedAt || null;
    if (frontUrl !== undefined) payload.id_card_front = frontUrl;
    if (backUrl !== undefined) payload.id_card_back = backUrl;
    if (profile.isRegistered !== undefined) payload.is_registered = profile.isRegistered;

    await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
  },

  async createAddress(addr: Omit<CustomerAddress, 'id'>): Promise<CustomerAddress | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    if (addr.isDefault) {
      await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId);
    }

    const { data, error } = await supabase
      .from('addresses')
      .insert({
        user_id: userId,
        label: addr.label,
        recipient_name: addr.recipientName,
        phone: addr.phone,
        line1: addr.line1,
        area: addr.area,
        city: addr.city,
        pincode: addr.pincode,
        landmark: addr.landmark || '',
        instructions: addr.instructions || '',
        is_default: addr.isDefault,
      })
      .select('*')
      .single();

    if (error || !data) return null;
    return mapDbAddressToApp(data);
  },

  async updateAddress(id: string, fields: Partial<CustomerAddress>): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;

    await supabase
      .from('addresses')
      .update({
        ...(fields.label !== undefined ? { label: fields.label } : {}),
        ...(fields.recipientName !== undefined ? { recipient_name: fields.recipientName } : {}),
        ...(fields.phone !== undefined ? { phone: fields.phone } : {}),
        ...(fields.line1 !== undefined ? { line1: fields.line1 } : {}),
        ...(fields.area !== undefined ? { area: fields.area } : {}),
        ...(fields.city !== undefined ? { city: fields.city } : {}),
        ...(fields.pincode !== undefined ? { pincode: fields.pincode } : {}),
        ...(fields.landmark !== undefined ? { landmark: fields.landmark } : {}),
        ...(fields.instructions !== undefined ? { instructions: fields.instructions } : {}),
        ...(fields.isDefault !== undefined ? { is_default: fields.isDefault } : {}),
      })
      .eq('id', id)
      .eq('user_id', userId);
  },

  async setDefaultAddress(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id).eq('user_id', userId);
  },

  async deleteAddress(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('addresses').delete().eq('id', id).eq('user_id', userId);
  },

  async saveDocument(doc: UploadedDocument, rawFile?: File): Promise<UploadedDocument | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    let storagePath: string | null = null;
    if (rawFile) {
      const safeName = rawFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      storagePath = `${userId}/${Date.now()}_${safeName}`;
      await supabase.storage.from('documents').upload(storagePath, rawFile, { upsert: true });
    }

    const { data, error } = await supabase
      .from('documents')
      .insert({
        user_id: userId,
        name: doc.name,
        size_bytes: doc.size,
        file_type: doc.fileType || 'pdf',
        storage_path: storagePath,
        data_url: doc.dataUrl && !doc.dataUrl.startsWith('blob:') ? doc.dataUrl : null,
        page_count: doc.pageCount,
        color_page_count: doc.colorPageCount,
        bw_page_count: doc.bwPageCount,
        status: doc.status,
        validation_message: doc.validationMessage || null,
        preview_pages: doc.previewPages || [],
        extracted_text: (doc.extractedText || []).slice(0, 50),
        extracted_metadata: doc.extractedMetadata || {},
        is_real_file: Boolean(doc.isRealFile),
      })
      .select('*')
      .single();

    if (error || !data) return null;
    return {
      ...doc,
      id: data.id,
    };
  },

  async deleteDocument(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;

    const { data: existing } = await supabase
      .from('documents')
      .select('storage_path')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing?.storage_path) {
      await supabase.storage.from('documents').remove([existing.storage_path]);
    }
    await supabase.from('documents').delete().eq('id', id).eq('user_id', userId);
  },

  async addCartItem(item: CartItem): Promise<string | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    // Strip bulky base64/renderedPages from cart JSON snapshot so DB rows remain fast
    const lightDoc: UploadedDocument = {
      ...item.document,
      renderedPages: undefined,
      extractedText: item.document.extractedText?.slice(0, 5),
    };

    const { data, error } = await supabase
      .from('cart_items')
      .insert({
        user_id: userId,
        product_id: item.product.id,
        document_id: isUuid(item.document.id) ? item.document.id : null,
        product_snapshot: item.product,
        customization: { ...item.customization, document: lightDoc },
        pricing: item.pricing,
        document_snapshot: lightDoc,
        copies: item.customization.copies || 1,
      })
      .select('id')
      .single();

    if (error || !data) return null;
    return data.id;
  },

  async updateCartItem(item: CartItem): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(item.id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase
      .from('cart_items')
      .update({
        customization: item.customization,
        pricing: item.pricing,
        copies: item.customization.copies || 1,
      })
      .eq('id', item.id)
      .eq('user_id', userId);
  },

  async removeCartItem(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('cart_items').delete().eq('id', id).eq('user_id', userId);
  },

  async clearCart(): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('cart_items').delete().eq('user_id', userId);
  },

  async createOrder(
    order: Order,
    extras?: { deliverySpeed?: 'standard' | 'express'; deliveryInstructions?: string; razorpaySignature?: string }
  ): Promise<Order | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    const lightItems = order.items.map((it) => ({
      ...it,
      document: { ...it.document, renderedPages: undefined },
      customization: { ...it.customization, document: { ...it.document, renderedPages: undefined } },
    }));

    const { data, error } = await supabase
      .from('orders')
      .insert({
        order_number: order.orderNumber,
        user_id: userId,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        customer_email: order.customerEmail,
        address_snapshot: order.address,
        items_snapshot: lightItems,
        pricing: order.pricing,
        subtotal: order.pricing.subtotal,
        delivery_fee: order.pricing.deliveryFee,
        home_delivery_charge: order.pricing.homeDeliveryCharge || 0,
        gst_tax: order.pricing.gstTax,
        discount: order.pricing.discount,
        total_amount: order.pricing.total,
        delivery_type: order.deliveryType || 'campus',
        delivery_speed: extras?.deliverySpeed || 'standard',
        delivery_instructions: extras?.deliveryInstructions || order.address.instructions || '',
        payment_method: order.paymentMethod,
        payment_status: order.paymentStatus,
        transaction_id: order.transactionId,
        razorpay_payment_id: order.razorpayPaymentId || null,
        razorpay_order_id: order.razorpayOrderId || null,
        razorpay_signature: extras?.razorpaySignature || null,
        order_status: order.orderStatus,
        barcode_token: order.barcodeToken,
        stages: order.stages,
        order_date_label: order.orderDate,
        estimated_delivery_date: order.estimatedDeliveryDate,
      })
      .select('*')
      .single();

    if (error || !data) return null;

    if (lightItems.length > 0) {
      await supabase.from('order_items').insert(
        lightItems.map((it) => ({
          order_id: data.id,
          user_id: userId,
          product_id: it.product.id,
          document_id: isUuid(it.document.id) ? it.document.id : null,
          product_snapshot: it.product,
          customization: it.customization,
          pricing: it.pricing,
          document_snapshot: it.document,
          copies: it.customization.copies || 1,
        }))
      );
    }

    await supabase.from('cart_items').delete().eq('user_id', userId);
    await supabase.from('notifications').insert({
      user_id: userId,
      title: `Order Confirmed: ${order.orderNumber}`,
      message: `Your Black Book order (${order.orderNumber}) of ₹${order.pricing.total} is confirmed and queued for printing.`,
      type: 'order',
      read: false,
      link_screen: 'my_orders',
    });

    return mapDbOrderToApp(data);
  },

  async setWishlist(productId: string, add: boolean): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;

    if (add) {
      await supabase
        .from('wishlists')
        .upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id' });
    } else {
      await supabase.from('wishlists').delete().eq('user_id', userId).eq('product_id', productId);
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('notifications').update({ read: true }).eq('id', id).eq('user_id', userId);
  },

  async markAllNotificationsRead(): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('notifications').update({ read: true }).eq('user_id', userId);
  },

  async deleteNotification(id: string): Promise<void> {
    if (!isSupabaseConfigured() || !supabase || !isUuid(id)) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    await supabase.from('notifications').delete().eq('id', id).eq('user_id', userId);
  },

  async createSupportTicket(subject: string, message: string, customerEmail?: string): Promise<string> {
    const ticketNumber = 'TKT-PB-' + Math.floor(10000 + Math.random() * 90000);
    if (!isSupabaseConfigured() || !supabase) return ticketNumber;

    const userId = await getAuthenticatedUserId();
    const { data, error } = await supabase
      .from('support_tickets')
      .insert({
        ticket_number: ticketNumber,
        user_id: userId,
        customer_email: customerEmail || '',
        subject: subject.trim(),
        message: message.trim(),
      })
      .select('ticket_number')
      .single();

    if (error || !data) return ticketNumber;
    return data.ticket_number;
  },

  async fetchProducts(): Promise<BlackBookProduct[] | null> {
    if (!isSupabaseConfigured() || !supabase) return null;
    const { data, error } = await supabase.from('products').select('*').eq('in_stock', true);
    if (error || !data || data.length === 0) return null;
    return data.map((row: any) => ({
      id: row.id,
      name: row.name,
      tagline: row.tagline,
      description: row.description,
      detailedDescription: row.detailed_description,
      category: row.category,
      badge: row.badge || undefined,
      startingPrice: Number(row.starting_price),
      originalPrice: Number(row.original_price),
      basePagesIncluded: Number(row.base_pages_included),
      image: row.image,
      gallery: Array.isArray(row.gallery) ? row.gallery : [],
      rating: Number(row.rating),
      reviewCount: Number(row.review_count),
      specifications: row.specifications || {},
      features: Array.isArray(row.features) ? row.features : [],
      popularFor: row.popular_for || '',
      inStock: Boolean(row.in_stock),
    }));
  },
};
