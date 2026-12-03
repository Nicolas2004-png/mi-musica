import AsyncStorage from '@react-native-async-storage/async-storage';

export type Track = {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  /** Dirección para escuchar en streaming. */
  url: string;
  /** Dirección de descarga (solo si la licencia lo permite). */
  downloadUrl?: string;
  /** false = el autor no permite descargar esta canción. */
  downloadAllowed?: boolean;
  image?: string;
  license?: string;
};

export type Artist = {
  id: string;
  name: string;
  image?: string;
};

// Canciones de ejemplo de SoundHelix (música generada, para pruebas).
// Solo se muestran si no se puede cargar el catálogo de Jamendo.
const BASE = 'https://www.soundhelix.com/examples/mp3';

export const DEMO_TRACKS: Track[] = Array.from({ length: 10 }, (_, i) => ({
  id: `soundhelix-${i + 1}`,
  title: `SoundHelix Song ${i + 1}`,
  artist: 'T. Schürger',
  url: `${BASE}/SoundHelix-Song-${i + 1}.mp3`,
}));

/* ---------- Registro de canciones ----------
 * Las canciones llegan de internet, pero las listas, el historial y las
 * descargas guardan solo identificadores. Este registro recuerda los datos de
 * cada canción (título, artista, portada…) para que todo siga funcionando
 * sin conexión.
 */
const registry = new Map<string, Track>();

export function registerTracks(tracks: Track[]): void {
  for (const t of tracks) registry.set(t.id, t);
}

export function getTrack(id: string): Track | undefined {
  return registry.get(id);
}

export function knownTracks(): Track[] {
  return Array.from(registry.values());
}

const PINNED_KEY = 'pinned-tracks:v1';

/** Carga las canciones guardadas en el dispositivo (listas, recientes, descargas). */
export async function loadPinnedTracks(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PINNED_KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as Track[];
    if (Array.isArray(list)) registerTracks(list.filter((t) => t && typeof t.id === 'string'));
  } catch {
    // ignorar
  }
}

/** Guarda solo las canciones que siguen en uso, para que el almacenamiento no crezca sin fin. */
export async function savePinnedTracks(ids: Iterable<string>): Promise<void> {
  try {
    const list: Track[] = [];
    for (const id of ids) {
      const t = registry.get(id);
      if (t) list.push(t);
    }
    await AsyncStorage.setItem(PINNED_KEY, JSON.stringify(list));
  } catch {
    // ignorar
  }
}
