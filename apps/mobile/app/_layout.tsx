import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ZugzwangProvider } from "../src/context/ZugzwangProvider";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ZugzwangProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#211f1c" },
            headerTintColor: "#ffffff",
            headerTitleStyle: { fontWeight: "700" },
            contentStyle: { backgroundColor: "#16130f" },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="game/[id]"
            options={{ title: "Game Review", headerBackTitle: "Back" }}
          />
          <Stack.Screen
            name="pattern/[id]"
            options={{ title: "Pattern Breakdown", headerBackTitle: "Back" }}
          />
        </Stack>
      </ZugzwangProvider>
    </SafeAreaProvider>
  );
}
