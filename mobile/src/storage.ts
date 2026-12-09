import * as SecureStore from 'expo-secure-store';

// The login token is kept in the device's secure storage (Keychain / Keystore), not in plain files.
const KEY = 'auth_token';

export const getStoredToken = () => SecureStore.getItemAsync(KEY);
export const storeToken = (token: string) => SecureStore.setItemAsync(KEY, token);
export const clearStoredToken = () => SecureStore.deleteItemAsync(KEY);
