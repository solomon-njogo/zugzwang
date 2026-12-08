import Constants from "expo-constants";
import { Platform } from "react-native";

export function resolveDefaultApiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri && Platform.OS !== "web") {
    const host = hostUri.split(":")[0]?.trim();
    if (host) {
      if (
        Platform.OS === "android" &&
        (host === "127.0.0.1" || host === "localhost")
      ) {
        return "http://10.0.2.2:4000";
      }
      return `http://${host}:4000`;
    }
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:4000";
  }

  return "http://localhost:4000";
}
