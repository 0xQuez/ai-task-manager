import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { Platform, View } from "react-native";
import { DitherBackground, Loading } from "../components/ui";
import { AuthProvider, useAuth } from "../lib/auth";
import { colors } from "../theme";

// Navigation theme with our background, so navigators never paint the default light gray.
const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surfaceRaised, text: colors.text, border: colors.border, primary: colors.accent },
};

/** Web: dark page background and theme color, also in dev where the static HTML shell isn't used. */
function useWebPageChrome() {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    document.documentElement.style.backgroundColor = colors.bg;
    document.body.style.backgroundColor = colors.bg;
    document.body.style.color = colors.text;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", colors.bg);
  }, []);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    mutations: { retry: 0 }, // never auto-retry writes: avoids duplicate inserts
  },
});

function RootNavigator() {
  const { session, loading } = useAuth();
  if (loading) return <Loading label="Restoring your session…" />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  useWebPageChrome();
  return (
    // Required by react-native-gesture-handler (swipe to delete).
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <ThemeProvider value={navTheme}>
        {/* Light status bar icons on the dark background. */}
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {/* The single dither layer, fixed behind every screen. */}
          <DitherBackground />
          <RootNavigator />
        </View>
      </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
