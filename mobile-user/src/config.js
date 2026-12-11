import Constants from 'expo-constants';

// Values come from mobile-user/.env (see .env.example). Expo inlines EXPO_PUBLIC_* at build time,
// so they must be read as literal `process.env.EXPO_PUBLIC_...` (no destructuring / dynamic keys).

// Backend URL is not a secret, so it keeps a safe production fallback.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || 'https://hoomzo.com/api';

export const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

// Google Maps (Geocoding) key: only from .env, never hardcoded.
export const GOOGLE_MAP_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAP_API_KEY || '';
if (__DEV__ && !GOOGLE_MAP_API_KEY) {
  console.warn('[config] EXPO_PUBLIC_GOOGLE_MAP_API_KEY is missing in mobile-user/.env: address search and location names will not work.');
}

export const REQUEST_TIMEOUT = 30000;
