import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { useAppStore, ScreenName } from '../store/useAppStore';
import { 
  Home, 
  PackageCheck, 
  User 
} from 'lucide-react-native';

export const BottomNavigation: React.FC = () => {
  const { currentScreen, navigateTo, orders } = useAppStore();

  const activeOrdersCount = orders.filter(
    (o) => o.orderStatus !== 'Delivered' && o.orderStatus !== 'Cancelled'
  ).length;

  const tabs: {
    name: string;
    screen: ScreenName;
    icon: (active: boolean) => React.ReactNode;
    badgeCount?: number;
  }[] = [
    {
      name: 'Home',
      screen: 'home',
      icon: (active) => (
        <Home 
          size={22} 
          color={active ? COLORS.darkOrange : COLORS.secondaryText} 
          strokeWidth={active ? 2.5 : 2} 
        />
      ),
    },
    {
      name: 'My Orders',
      screen: 'my_orders',
      icon: (active) => (
        <PackageCheck 
          size={22} 
          color={active ? COLORS.darkOrange : COLORS.secondaryText} 
          strokeWidth={active ? 2.5 : 2} 
        />
      ),
      badgeCount: activeOrdersCount > 0 ? activeOrdersCount : undefined,
    },
    {
      name: 'Profile',
      screen: 'profile',
      icon: (active) => (
        <User 
          size={22} 
          color={active ? COLORS.darkOrange : COLORS.secondaryText} 
          strokeWidth={active ? 2.5 : 2} 
        />
      ),
    },
  ];

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.navBar}>
        {tabs.map((tab) => {
          const isActive = currentScreen === tab.screen;

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.tabButton}
              onPress={() => navigateTo(tab.screen)}
              activeOpacity={0.7}
              accessibilityLabel={tab.name}
              accessibilityRole="button"
            >
              <View style={[styles.iconContainer, isActive && styles.activeIconContainer]}>
                {tab.icon(isActive)}
                {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{tab.badgeCount}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
                {tab.name}
              </Text>
              {isActive && <View style={styles.activeDot} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    backgroundColor: 'transparent',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    paddingTop: 4,
    alignItems: 'center',
    width: '100%',
  },
  navBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: RADIUS.full,
    paddingVertical: SPACING.xs + 2,
    paddingHorizontal: SPACING.md,
    width: '100%',
    maxWidth: 500,
    justifyContent: 'space-around',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.08)',
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    } as any : {}),
  },
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    flex: 1,
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    borderRadius: RADIUS.md,
  },
  activeIconContainer: {
    backgroundColor: '#EEEFE3',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  activeTabLabel: {
    color: COLORS.darkOrange,
    fontWeight: '700',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.darkOrange,
    marginTop: 2,
  },
  tabBadge: {
    position: 'absolute',
    top: 0,
    right: -3,
    backgroundColor: COLORS.darkOrange,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  tabBadgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: 'bold',
  },
});
