import AsyncStorage from '@react-native-async-storage/async-storage';
import { Artist } from './tracks';

export type Playlist = {
  id: string;
  name: string;
  trackIds: string[];
};

const KEY = 'playlists:v1';

export async function loadPlaylists(): Promise<Playlist[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Playlist[]) : [];
  } catch {
    return [];
  }
}

// Artistas que el usuario sigue (se guardan solo en el dispositivo).
const FOLLOWED_KEY = 'followed-artists:v1';

export async function loadFollowed(): Promise<Artist[]> {
  try {
    const raw = await AsyncStorage.getItem(FOLLOWED_KEY);
    const list = raw ? (JSON.parse(raw) as Artist[]) : [];
    return Array.isArray(list) ? list.filter((a) => a && typeof a.id === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveFollowed(artists: Artist[]): Promise<void> {
  try {
    await AsyncStorage.setItem(FOLLOWED_KEY, JSON.stringify(artists));
  } catch {
    // ignorar
  }
}

// ¿Ya eligió el usuario sus artistas la primera vez que abrió la app?
const ONBOARDED_KEY = 'onboarded-artists:v1';

export async function loadOnboarded(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function saveOnboarded(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // ignorar
  }
}

const RECENT_KEY = 'recent:v1';

export async function loadRecent(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveRecent(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {
    // ignorar
  }
}

export async function savePlaylists(playlists: Playlist[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(playlists));
  } catch {
    // Si falla el guardado, la app sigue funcionando con los datos en memoria.
  }
}
