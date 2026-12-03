import AsyncStorage from '@react-native-async-storage/async-storage';

export type Profile = {
  name: string;
  age: number;
  artists: string[];
};

// El perfil se guarda solo en el dispositivo; la app no lo envía a ningún servidor.
const KEY = 'profile:v1';

export async function loadProfile(): Promise<Profile | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Profile>;
    if (typeof p.name !== 'string' || typeof p.age !== 'number' || !Array.isArray(p.artists)) {
      return null;
    }
    return { name: p.name, age: p.age, artists: p.artists };
  } catch {
    return null;
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Si falla el guardado, la app sigue con el perfil en memoria.
  }
}
