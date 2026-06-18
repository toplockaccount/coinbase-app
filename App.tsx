import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFonts } from 'expo-font';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';

import { WalletProvider } from './src/contexts/WalletContext';
import { ProfileAvatarProvider } from './src/contexts/ProfileAvatarContext';
import { BalanceCardBackgroundProvider } from './src/contexts/BalanceCardBackgroundContext';
import { WalletThemeProvider } from './src/contexts/ThemeContext';
import { HomeHeaderColorProvider } from './src/contexts/HomeHeaderColorContext';
import { PriceAlertProvider, InAppNotificationBanner } from './src/contexts/PriceAlertContext';
import { navigationRef } from './src/navigation/navigationRef';
import ProfileAvatarPickerModal from './src/components/ProfileAvatarPickerModal';
import BalanceCardBackgroundPickerModal from './src/components/BalanceCardBackgroundPickerModal';
import PinLockScreen from './src/components/PinLockScreen';
import RootNavigation from './src/navigation/RootNavigation';
import { createWalletTheme, type WalletColorScheme } from './src/theme';
import { requestNotificationPermissions } from './src/services/notificationService';


const THEME_MODE_KEY = 'walletapp:themeMode';

function isWalletColorScheme(value: unknown): value is WalletColorScheme {
  return value === 'light' || value === 'dark' || value === 'matte';
}

export default function App() {
  const [themeMode, setThemeModeState] = useState<WalletColorScheme>('light');
  const walletTheme = useMemo(() => createWalletTheme(themeMode), [themeMode]);
  const [isUnlocked, setIsUnlocked] = useState(true);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    AsyncStorage.getItem(THEME_MODE_KEY)
      .then((storedMode) => {
        if (isWalletColorScheme(storedMode)) {
          setThemeModeState(storedMode);
        }
      })
      .catch(() => undefined);
    
    // Request notification permissions for native iOS/Android banners
    requestNotificationPermissions().catch(() => undefined);
  }, []);

  const setThemeMode = useCallback((nextMode: WalletColorScheme) => {
    setThemeModeState(nextMode);
    AsyncStorage.setItem(THEME_MODE_KEY, nextMode).catch(() => undefined);
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={[styles.loading, { backgroundColor: walletTheme.colors.background }]}>
        <Text style={[styles.loadingText, { color: walletTheme.colors.text }]}>Loading...</Text>
      </View>
    );
  }

  const theme = {
    ...DefaultTheme,
    dark: walletTheme.isDark,
    colors: {
      ...DefaultTheme.colors,
      primary: walletTheme.colors.primary,
      background: walletTheme.colors.background,
      card: walletTheme.colors.card,
      text: walletTheme.colors.text,
      border: walletTheme.colors.border,
      notification: walletTheme.colors.error,
    },
  };

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <WalletThemeProvider mode={themeMode} setMode={setThemeMode} theme={walletTheme}>
        {!isUnlocked ? (
          <>
            <StatusBar style={walletTheme.isDark ? 'light' : 'dark'} />
            <PinLockScreen walletTheme={walletTheme} onUnlock={() => setIsUnlocked(true)} />
          </>
        ) : (
        <WalletProvider>
          <PriceAlertProvider>
            <ProfileAvatarProvider>
              <BalanceCardBackgroundProvider>
                <HomeHeaderColorProvider>
                  <GestureHandlerRootView style={{ flex: 1 }}>
                    <NavigationContainer ref={navigationRef} theme={theme}>
                      <StatusBar style={walletTheme.isDark ? 'light' : 'dark'} />
                      <RootNavigation />
                      <ProfileAvatarPickerModal />
                      <BalanceCardBackgroundPickerModal />
                      <InAppNotificationBanner />
                    </NavigationContainer>
                  </GestureHandlerRootView>
                </HomeHeaderColorProvider>
              </BalanceCardBackgroundProvider>
            </ProfileAvatarProvider>
          </PriceAlertProvider>
        </WalletProvider>
        )}
      </WalletThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
});
