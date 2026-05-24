import 'react-native-url-polyfill/auto';
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text, View, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, typography } from '@/theme';

import { LoginScreen }       from '@/screens/auth/LoginScreen';
import { RegisterScreen }    from '@/screens/auth/RegisterScreen';
import { HomeScreen }        from '@/screens/HomeScreen';
import { LeaderboardScreen } from '@/screens/LeaderboardScreen';
import { MarketplaceScreen } from '@/screens/MarketplaceScreen';
import { AddListingScreen }  from '@/screens/AddListingScreen';
import { ChatListScreen }    from '@/screens/ChatListScreen';
import { ChatScreen }        from '@/screens/ChatScreen';
import { ProfileScreen }     from '@/screens/ProfileScreen';

import {
  RootStackParamList, AuthStackParamList,
  HomeStackParamList, ChatStackParamList,
} from '@/types';

// ─── Navigators ──────────────────────────────────────────────────────────────
const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const ChatStack = createNativeStackNavigator<ChatStackParamList>();
const Tab       = createBottomTabNavigator();

// ─── Auth Navigator ───────────────────────────────────────────────────────────
function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login"    component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
}

// ─── Home Stack ───────────────────────────────────────────────────────────────
function HomeNavigator() {
  return (
    <HomeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <HomeStack.Screen
        name="HomeScreen"
        component={HomeScreen}
        options={{ title: 'EcoSwap 🌿' }}
      />
      <HomeStack.Screen
        name="Leaderboard"
        component={LeaderboardScreen}
        options={{ title: 'Κατάταξη Γειτονιών' }}
      />
    </HomeStack.Navigator>
  );
}

// ─── Chat Stack ───────────────────────────────────────────────────────────────
function ChatNavigator() {
  return (
    <ChatStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <ChatStack.Screen
        name="ChatList"
        component={ChatListScreen}
        options={{ headerShown: false }}
      />
      <ChatStack.Screen name="Chat" component={ChatScreen} />
    </ChatStack.Navigator>
  );
}

// ─── Tab icon helper ──────────────────────────────────────────────────────────
function TabIcon({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) {
  return (
    <View style={tabStyles.icon}>
      <Text style={tabStyles.emoji}>{emoji}</Text>
      <Text style={[tabStyles.label, focused && tabStyles.labelFocused]}>{label}</Text>
    </View>
  );
}

const tabStyles = StyleSheet.create({
  icon:         { alignItems: 'center', paddingTop: 4 },
  emoji:        { fontSize: 22 },
  label:        { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  labelFocused: { color: colors.primary, fontWeight: '600' },
});

// ─── Main Tab Navigator ───────────────────────────────────────────────────────
function MainNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 72,
          paddingBottom: 8,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeNavigator}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" label="Αρχική" focused={focused} /> }}
      />
      <Tab.Screen
        name="MarketplaceTab"
        component={MarketplaceScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🛍" label="Αγορά" focused={focused} /> }}
      />
      <Tab.Screen
        name="AddListingTab"
        component={AddListingScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="➕" label="Ανάρτηση" focused={focused} /> }}
      />
      <Tab.Screen
        name="ChatTab"
        component={ChatNavigator}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💬" label="Μηνύματα" focused={focused} /> }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="👤" label="Προφίλ" focused={focused} /> }}
      />
    </Tab.Navigator>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  const { session, loading, setSession } = useAuthStore();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => setSession(s));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🌿</Text>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <RootStack.Navigator screenOptions={{ headerShown: false }}>
          {session
            ? <RootStack.Screen name="Main" component={MainNavigator} />
            : <RootStack.Screen name="Auth"  component={AuthNavigator} />
          }
        </RootStack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
