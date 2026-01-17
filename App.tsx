import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DashboardScreen, InsightsScreen, SettingsScreen, SubscriptionsScreen } from './src/screens';
import { SubscriptionsProvider } from './src/lib/subscriptions';
import { colors } from './src/theme';

export type RootTabParamList = {
  Dashboard: undefined;
  Subscriptions: undefined;
  Insights: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

export default function App() {
  return (
    <SafeAreaProvider>
      <SubscriptionsProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarActiveTintColor: colors.primary,
              tabBarInactiveTintColor: colors.muted,
              tabBarStyle: {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                paddingTop: 6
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
        </NavigationContainer>
      </SubscriptionsProvider>
    </SafeAreaProvider>
  );
}
