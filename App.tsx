import type { ComponentType } from 'react';
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Platform } from 'react-native';
import { BottomNavigation } from './src/components/BottomNavigation';
import { FilterModal } from './src/components/FilterModal';
import { Header } from './src/components/Header';
import { COLORS, FONTS } from './src/constants/theme';
import { AuthOnboardingScreen } from './src/screens/AuthOnboardingScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProductDetailsScreen } from './src/screens/ProductDetailsScreen';
import { CustomizeScreen } from './src/screens/CustomizeScreen';
import { DocumentUploadScreen } from './src/screens/DocumentUploadScreen';
import { VirtualBookPreviewScreen } from './src/screens/VirtualBookPreviewScreen';
import { CartScreen } from './src/screens/CartScreen';
import { CheckoutScreen } from './src/screens/CheckoutScreen';
import { RazorpayPaymentScreen } from './src/screens/RazorpayPaymentScreen';
import { OrderConfirmationScreen } from './src/screens/OrderConfirmationScreen';
import { MyOrdersScreen } from './src/screens/MyOrdersScreen';
import { OrderDetailsScreen } from './src/screens/OrderDetailsScreen';
import { WishlistScreen } from './src/screens/WishlistScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SavedAddressesScreen } from './src/screens/SavedAddressesScreen';
import { MyDocumentsScreen } from './src/screens/MyDocumentsScreen';
import { SupportScreen } from './src/screens/SupportScreen';

import { ScreenName, useAppStore } from './src/store/useAppStore';
import { supabase, isSupabaseConfigured } from './src/lib/supabase';

const screens: Record<ScreenName, ComponentType> = {
  home: HomeScreen,
  auth_onboarding: AuthOnboardingScreen,
  product_details: ProductDetailsScreen,
  customize: CustomizeScreen,
  document_upload: DocumentUploadScreen,
  book_preview: VirtualBookPreviewScreen,
  document_preview: VirtualBookPreviewScreen,
  cart: CartScreen,
  checkout: CheckoutScreen,
  razorpay_payment: RazorpayPaymentScreen,
  order_confirmation: OrderConfirmationScreen,
  my_orders: MyOrdersScreen,
  order_details: OrderDetailsScreen,
  wishlist: WishlistScreen,
  notifications: NotificationsScreen,
  profile: ProfileScreen,
  saved_addresses: SavedAddressesScreen,
  my_documents: MyDocumentsScreen,
  support: SupportScreen,
  search: HomeScreen,
};

const screenTitles: Record<ScreenName, string> = {
  home: 'Print Bizz',
  auth_onboarding: 'Student Verification & Sign-In',
  product_details: 'Product Details',
  customize: 'Customize Your Black Book',
  document_upload: 'Upload Document',
  book_preview: 'Virtual Black Book Preview',
  document_preview: 'Virtual Black Book Preview',
  cart: 'Shopping Cart',
  checkout: 'Checkout',
  razorpay_payment: 'Razorpay Online Payment',
  order_confirmation: 'Order Confirmation',
  my_orders: 'My Orders',
  order_details: 'Order Details',
  wishlist: 'My Wishlist',
  notifications: 'Notifications',
  profile: 'Profile & Account',
  saved_addresses: 'Saved Addresses',
  my_documents: 'My Documents',
  support: 'Help & Support',
  search: 'Search Products',
};

// Bottom tabs navigation is shown on these primary screens
const tabScreens: ScreenName[] = ['home', 'my_orders', 'profile', 'search'];

export default function App() {
  const currentScreen = useAppStore((state) => state.currentScreen);
  const hydrateFromSupabase = useAppStore((state) => state.hydrateFromSupabase);
  const navigateTo = useAppStore((state) => state.navigateTo);

  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) return;

    const syncSessionUser = async (user: any, event?: string) => {
      if (!user) return;
      await hydrateFromSupabase({
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.user_metadata?.full_name || user.user_metadata?.name || null,
        avatar: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        provider: user.app_metadata?.provider || null,
      });

      const prof = useAppStore.getState().userProfile;
      if (event === 'SIGNED_IN' && !prof.isRegistered) {
        navigateTo('auth_onboarding');
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data?.session?.user) {
        syncSessionUser(data.session.user);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) {
        syncSessionUser(session.user, event);
      }
    });

    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, [hydrateFromSupabase, navigateTo]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      if (!document.getElementById('plus-jakarta-sans-font')) {
        const link = document.createElement('link');
        link.id = 'plus-jakarta-sans-font';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
        document.head.appendChild(link);
      }
    }
  }, []);

  const activeScreenName: ScreenName = currentScreen;
  const Screen = screens[activeScreenName] || HomeScreen;
  const isConfirmation = activeScreenName === 'order_confirmation';
  const isOnboarding = activeScreenName === 'auth_onboarding';

  return (
    <View style={styles.app}>
      <StatusBar style="dark" />
      {!isConfirmation && !isOnboarding && activeScreenName !== 'home' && (
        <Header
          title={screenTitles[activeScreenName]}
          showBack={true}
          showSearch={activeScreenName === 'search'}
          showFilter={activeScreenName === 'search'}
        />
      )}
      <View style={styles.content}>
        <Screen />
      </View>
      {!isOnboarding && tabScreens.includes(activeScreenName) && <BottomNavigation />}
      <FilterModal />
    </View>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    minHeight: '100%',
    backgroundColor: COLORS.background,
    fontFamily: FONTS.family,
    ...(Platform.OS === 'web' ? {
      backgroundImage: `
        radial-gradient(circle at 85% 5%, rgba(236, 94, 39, 0.12), transparent 45%),
        linear-gradient(135deg, rgba(236, 94, 39, 0.08) 0%, rgba(253, 253, 241, 0.95) 45%, #FAFAEE 100%)
      `,
      backgroundAttachment: 'fixed',
    } as any : {}),
  },
  content: {
    flex: 1,
  },
});
