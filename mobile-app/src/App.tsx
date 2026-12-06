import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AuthProvider, useMobileAuth } from './context/AuthContext';
import { COLORS } from './theme/colors';
import { SplashScreen } from './screens/SplashScreen';
import { LoginScreen } from './screens/LoginScreen';
import { RegistrationScreen } from './screens/RegistrationScreen';
import { PendingApprovalScreen } from './screens/PendingApprovalScreen';
import { HomeDashboardScreen } from './screens/HomeDashboardScreen';
import { CatalogueScreen } from './screens/CatalogueScreen';
import { SearchFiltersScreen } from './screens/SearchFiltersScreen';
import { ProductDetailsScreen } from './screens/ProductDetailsScreen';
import { SubmitOrderRequestScreen } from './screens/SubmitOrderRequestScreen';
import { MyOrdersScreen } from './screens/MyOrdersScreen';
import { OrderTrackingScreen } from './screens/OrderTrackingScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { AdminMobileScreen } from './screens/AdminMobileScreen';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const GoldDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.obsidian,
    card: COLORS.charcoal,
    text: COLORS.ivory,
    border: COLORS.border,
    primary: COLORS.gold,
  },
};

const ApprovedTabs: React.FC = () => (
  <Tabs.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: COLORS.charcoal },
      headerTintColor: COLORS.ivory,
      tabBarStyle: { backgroundColor: COLORS.charcoal, borderTopColor: COLORS.border },
      tabBarActiveTintColor: COLORS.gold,
      tabBarInactiveTintColor: COLORS.mutedText,
    }}
  >
    <Tabs.Screen
      name="HomeTab"
      component={HomeDashboardScreen}
      options={{ title: 'Home', headerShown: false }}
    />
    <Tabs.Screen
      name="CatalogueTab"
      component={CatalogueScreen}
      options={{ title: 'Catalogue', headerShown: false }}
    />
    <Tabs.Screen
      name="OrdersTab"
      component={MyOrdersScreen}
      options={{ title: 'My Orders', headerShown: false }}
    />
    <Tabs.Screen
      name="ProfileTab"
      component={ProfileScreen}
      options={{ title: 'Profile', headerShown: false }}
    />
  </Tabs.Navigator>
);

const RootNavigator: React.FC = () => {
  const { account, retailer, initializing } = useMobileAuth();

  if (initializing) {
    return <SplashScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.charcoal },
        headerTintColor: COLORS.champagne,
        contentStyle: { backgroundColor: COLORS.obsidian },
      }}
    >
      {!account ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen
            name="Registration"
            component={RegistrationScreen}
            options={{ title: 'Shop Registration' }}
          />
        </>
      ) : account.roleType === 'SUPER_ADMIN' || account.roleType === 'STAFF' ? (
        <Stack.Screen
          name="AdminMobile"
          component={AdminMobileScreen}
          options={{ headerShown: false }}
        />
      ) : !retailer || retailer.status !== 'APPROVED' ? (
        <Stack.Screen
          name="PendingApproval"
          component={PendingApprovalScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={ApprovedTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="SearchFilters"
            component={SearchFiltersScreen}
            options={{ title: 'Search & Filters' }}
          />
          <Stack.Screen
            name="ProductDetails"
            component={ProductDetailsScreen}
            options={{ title: 'Jewellery Details' }}
          />
          <Stack.Screen
            name="SubmitOrderRequest"
            component={SubmitOrderRequestScreen}
            options={{ title: 'Submit Request' }}
          />
          <Stack.Screen
            name="OrderTracking"
            component={OrderTrackingScreen}
            options={{ title: 'Order Tracking' }}
          />
          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{ title: 'Notifications' }}
          />
        </>
      )}
    </Stack.Navigator>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer theme={GoldDarkTheme}>
        <StatusBar style="light" />
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
