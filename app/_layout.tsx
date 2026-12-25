import {
  Amiri_400Regular,
  Amiri_700Bold,
  useFonts,
} from '@expo-google-fonts/amiri';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { registerBackgroundTask } from '../src/lib/background';
import { configureNotificationHandler, rescheduleAll } from '../src/lib/scheduler';
import { useTheme } from '../src/components/theme';
import { UpdatePrompt } from '../src/components/UpdatePrompt';
import { loadSettings } from '../src/lib/settings';
import { checkForUpdate, maybeAutoCheck } from '../src/lib/updater';

SplashScreen.preventAutoHideAsync().catch(() => {});

// The web build has no last-response API and the hook throws there. Platform.OS never
// changes at runtime, so hook order stays stable.
const useLastResponse: typeof Notifications.useLastNotificationResponse =
  Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

export default function RootLayout() {
  const c = useTheme();
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({ Amiri_400Regular, Amiri_700Bold });
  // A font failure must not leave a blank app.
  const ready = fontsLoaded || !!fontError;
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Notification handler, initial scheduling and background refresh.
  useEffect(() => {
    configureNotificationHandler();
    rescheduleAll().catch(() => {});
    registerBackgroundTask().catch(() => {});

    // Automatic update check: throttled to once per 24 h inside maybeAutoCheck.
    const autoCheck = () => {
      loadSettings()
        .then((st) => maybeAutoCheck(st.autoCheckUpdates))
        .catch(() => {});
    };
    autoCheck();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        rescheduleAll().catch(() => {});
        autoCheck();
      }
    });
    return () => sub.remove();
  }, []);

  // Open the matching category when a notification is tapped.
  const lastResponse = useLastResponse();
  useEffect(() => {
    if (!ready || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = lastResponse.notification.request.content.data as
      | { categoryId?: string; updateVersion?: string }
      | undefined;
    if (data?.updateVersion) {
      // A fresh process has no release to show yet, so look it up; this opens the prompt.
      checkForUpdate(true);
      return;
    }
    // navigate (not push) so repeated taps don't stack duplicate screens.
    if (data?.categoryId) router.navigate(`/category/${data.categoryId}`);
  }, [lastResponse, router, ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.accent,
          headerTitleStyle: { color: c.text },
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Azkar' }} />
        <Stack.Screen name="category/[id]" options={{ title: '', headerBackButtonDisplayMode: 'minimal' }} />
      </Stack>
      <UpdatePrompt />
    </>
  );
}
