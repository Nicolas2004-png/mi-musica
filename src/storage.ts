import AsyncStorage from '@react-native-async-storage/async-storage';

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
