import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "retailflow_mobile_session";

export async function saveSession(session) {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function getSession() {
  const value = await SecureStore.getItemAsync(SESSION_KEY);

  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
