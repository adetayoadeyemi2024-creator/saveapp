import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { enableScreens } from 'react-native-screens';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DashboardScreen,
  EditSubscriptionScreen,
  InsightsScreen,
  OnboardingScreen,
  PasteCsvImportScreen,
  PasteReceiptScreen,
  ReviewImportScreen,
  SavingsHistoryScreen,
  SettingsScreen,
  SubscriptionDetailsScreen,
  SubscriptionsScreen,
  UpcomingScreen
} from './src/screens';
import { SubscriptionsProvider } from './src/lib/subscriptions';
import { colors } from './src/theme';

enableScreens(true);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type RootTabParamList = {
  Dashboard: undefined;
  Subscriptions: { focusId?: string } | undefined;
  Insights: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<RootTabParamList>;
  Onboarding: undefined;
  SubscriptionDetails: { id: string };
  EditSubscription: { subscriptionId: string };
  PasteCsvImport: undefined;
  PasteReceipt: undefined;
  ReviewImport: {
    candidates?: import('./src/lib/importCsv').ImportCandidate[];
    detected?: import('./src/lib/receiptParser').DetectedSubscription;
  };
  Upcoming: { mode: 'trials' | 'renewals' };
  SavingsHistory: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function TabsNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: 0,
          elevation: 0,
          zIndex: 999,
          backgroundColor: '#fff'
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'grid-outline';
          if (route.name === 'Dashboard') iconName = 'grid-outline';
          if (route.name === 'Subscriptions') iconName = 'repeat-outline';
          if (route.name === 'Insights') iconName = 'pulse-outline';
          if (route.name === 'Settings') iconName = 'settings-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        }
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Subscriptions" component={SubscriptionsScreen} />
      <Tab.Screen name="Insights" component={InsightsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList | null>(null);

  useEffect(() => {
    const loadOnboardingState = async () => {
      try {
        const stored = await AsyncStorage.getItem('saveapp_has_seen_onboarding');
        setInitialRoute(stored ? 'Tabs' : 'Onboarding');
      } catch (error) {
        console.warn('Failed to load onboarding state', error);
        setInitialRoute('Onboarding');
      }
    };

    void loadOnboardingState();
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      console.log('Notification received', notification.request.identifier);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  if (!initialRoute) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SubscriptionsProvider>
          <NavigationContainer>
            <StatusBar style="dark" />
            <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
              <Stack.Screen name="Onboarding" component={OnboardingScreen} />
              <Stack.Screen name="Tabs" component={TabsNavigator} />
              <Stack.Screen name="SubscriptionDetails" component={SubscriptionDetailsScreen} />
              <Stack.Screen name="EditSubscription" component={EditSubscriptionScreen} />
              <Stack.Screen name="PasteCsvImport" component={PasteCsvImportScreen} />
              <Stack.Screen name="PasteReceipt" component={PasteReceiptScreen} />
              <Stack.Screen name="ReviewImport" component={ReviewImportScreen} />
              <Stack.Screen name="Upcoming" component={UpcomingScreen} />
              <Stack.Screen name="SavingsHistory" component={SavingsHistoryScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </SubscriptionsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
