import "react-native-get-random-values";

import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as aesjs from "aes-js";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

class EncryptedSessionStorage {
  private getEncryptionKeyName(key: string) {
    const safeKey = key.replace(/[^A-Za-z0-9._-]/g, "_");
    return `bidly-${safeKey}-encryption-key`;
  }

  async getItem(key: string): Promise<string | null> {
    const storedValue = await AsyncStorage.getItem(key);
    if (!storedValue || Platform.OS === "web") return storedValue;

    const encryptionKeyHex = await SecureStore.getItemAsync(this.getEncryptionKeyName(key));
    if (!encryptionKeyHex) {
      await AsyncStorage.removeItem(key);
      return null;
    }

    const cipher = new aesjs.ModeOfOperation.ctr(
      aesjs.utils.hex.toBytes(encryptionKeyHex),
      new aesjs.Counter(1)
    );
    const decryptedBytes = cipher.decrypt(aesjs.utils.hex.toBytes(storedValue));
    return aesjs.utils.utf8.fromBytes(decryptedBytes);
  }

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }

    const encryptionKey = globalThis.crypto.getRandomValues(new Uint8Array(32));
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
    const encryptedBytes = cipher.encrypt(aesjs.utils.utf8.toBytes(value));

    await SecureStore.setItemAsync(
      this.getEncryptionKeyName(key),
      aesjs.utils.hex.fromBytes(encryptionKey)
    );
    await AsyncStorage.setItem(key, aesjs.utils.hex.fromBytes(encryptedBytes));
  }

  async removeItem(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
    if (Platform.OS !== "web") {
      await SecureStore.deleteItemAsync(this.getEncryptionKeyName(key));
    }
  }
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
const legacyAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
const supabaseKey = publishableKey || legacyAnonKey;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: new EncryptedSessionStorage(),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
