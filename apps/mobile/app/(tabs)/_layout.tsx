import React from "react";
import type { ColorValue } from "react-native";
import { Tabs } from "expo-router";
import Svg, { Path, Rect } from "react-native-svg";

function TabIcon({
  name,
  color,
}: {
  name: "insights" | "games" | "workbench" | "settings";
  color: ColorValue;
}) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      {name === "insights" && (
        <Path
          d="M4 19h16M7 16V9m5 7V5m5 11v-5"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
      {name === "games" && (
        <Rect
          x={4}
          y={4}
          width={16}
          height={16}
          rx={3}
          stroke={color}
          strokeWidth={2}
        />
      )}
      {name === "workbench" && (
        <Path
          d="M9 19h6l-1-6 3-4-2-4-3 2-3-2-2 4 3 4-1 6z"
          stroke={color}
          strokeWidth={1.9}
          strokeLinejoin="round"
        />
      )}
      {name === "settings" && (
        <Path
          d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#211f1c" },
        headerTintColor: "#ffffff",
        headerTitleStyle: { fontWeight: "800" },
        tabBarStyle: {
          backgroundColor: "#211f1c",
          borderTopColor: "rgba(255,255,255,0.1)",
        },
        tabBarActiveTintColor: "#81b64c",
        tabBarInactiveTintColor: "#9e9c99",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Insights",
          tabBarIcon: ({ color }) => <TabIcon name="insights" color={color} />,
        }}
      />
      <Tabs.Screen
        name="games"
        options={{
          title: "Games",
          tabBarIcon: ({ color }) => <TabIcon name="games" color={color} />,
        }}
      />
      <Tabs.Screen
        name="workbench"
        options={{
          title: "Workbench",
          tabBarIcon: ({ color }) => <TabIcon name="workbench" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Sync & Setup",
          tabBarIcon: ({ color }) => <TabIcon name="settings" color={color} />,
        }}
      />
    </Tabs>
  );
}
