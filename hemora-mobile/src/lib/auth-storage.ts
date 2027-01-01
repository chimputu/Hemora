import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UserSummary } from "@/types/api";

const KEYS = {
  accessToken: "hemora-access-token",
  refreshToken: "hemora-refresh-token",
  user: "hemora-user",
} as const;

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

// In-memory session used when "Remember me" is unchecked or as active cache
let memorySession: StoredSession | null = null;
let persistSession = true;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
    return;
  }

  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
  } catch {
    // Fall back only when SecureStore is unavailable (e.g. unsupported runtime)
  }

  if (__DEV__) {
    await AsyncStorage.setItem(key, value);
  }
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(key);
    }
    return null;
  }

  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) {
      return await SecureStore.getItemAsync(key);
    }
  } catch {
    // Fall back only in dev
  }

  if (__DEV__) {
    return AsyncStorage.getItem(key);
  }
  return null;
}

async function removeItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
    }
    return;
  }

  try {
    const available = await SecureStore.isAvailableAsync();
    if (available) {
      await SecureStore.deleteItemAsync(key);
    }
  } catch {
    // ignore
  }
  await AsyncStorage.removeItem(key).catch(() => {});
}

export async function saveSession(
  session: StoredSession,
  rememberMe = true
): Promise<void> {
  memorySession = session;
  persistSession = rememberMe;

  if (!rememberMe) {
    await clearPersistedSession();
    return;
  }

  await Promise.all([
    setItem(KEYS.accessToken, session.accessToken),
    setItem(KEYS.refreshToken, session.refreshToken),
    setItem(KEYS.user, JSON.stringify(session.user)),
  ]);
}

export async function updateTokens(
  accessToken: string,
  refreshToken: string
): Promise<void> {
  if (memorySession) {
    memorySession = { ...memorySession, accessToken, refreshToken };
  }
  if (!persistSession) return;

  await Promise.all([
    setItem(KEYS.accessToken, accessToken),
    setItem(KEYS.refreshToken, refreshToken),
  ]);
}

export async function updateStoredUser(user: UserSummary): Promise<void> {
  if (memorySession) {
    memorySession = { ...memorySession, user };
  }
  if (!persistSession) return;
  await setItem(KEYS.user, JSON.stringify(user));
}

export async function loadSession(): Promise<StoredSession | null> {
  if (memorySession) return memorySession;

  const [accessToken, refreshToken, userRaw] = await Promise.all([
    getItem(KEYS.accessToken),
    getItem(KEYS.refreshToken),
    getItem(KEYS.user),
  ]);

  if (!accessToken || !refreshToken || !userRaw) return null;

  try {
    const user = JSON.parse(userRaw) as UserSummary;
    memorySession = { accessToken, refreshToken, user };
    persistSession = true;
    return memorySession;
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearPersistedSession(): Promise<void> {
  await Promise.all([
    removeItem(KEYS.accessToken),
    removeItem(KEYS.refreshToken),
    removeItem(KEYS.user),
  ]);
}

export async function clearSession(): Promise<void> {
  memorySession = null;
  persistSession = true;
  await clearPersistedSession();
}
