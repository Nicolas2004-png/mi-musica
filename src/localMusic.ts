import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Track, registerTracks } from './tracks';

// Música propia del usuario (mp3 u otros audios que ya tiene en su teléfono).
// Se copia a la carpeta de la app, así suena sin internet y no depende de nadie.
const KEY = 'local-music:v1';
const DIR_NAME = 'mymusic';

type Saved = { id: string; fileName: string; title: string; artist: string };

function dir(): Directory {
  const d = new Directory(Paths.document, DIR_NAME);
  if (!d.exists) d.create({ idempotent: true });
  return d;
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** "Metallica - Nothing Else Matters.mp3" → artista y título. */
export function parseName(fileName: string): { artist: string; title: string } {
  const base = fileName.replace(/\.[a-zA-Z0-9]{2,5}$/, '').replace(/_/g, ' ').trim();
  const m = base.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) return { artist: m[1].trim(), title: m[2].trim() };
  return { artist: 'Artista desconocido', title: base || 'Sin título' };
}

function toTrack(s: Saved): Track {
  return {
    id: s.id,
    title: s.title,
    artist: s.artist,
    artistId: `local-${slug(s.artist)}`,
    url: new File(dir(), s.fileName).uri,
    downloadAllowed: false,
    license: 'local',
  };
}

async function loadSaved(): Promise<Saved[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Saved[]) : [];
    return Array.isArray(list) ? list.filter((s) => s && typeof s.id === 'string') : [];
  } catch {
    return [];
  }
}

async function persist(list: Saved[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignorar
  }
}

export function useLocalMusic() {
  const [tracks, setTracks] = useState<Track[]>([]);

  const refresh = useCallback(async () => {
    const saved = (await loadSaved()).filter((s) => {
      try {
        return new File(dir(), s.fileName).exists;
      } catch {
        return false;
      }
    });
    const list = saved.map(toTrack);
    registerTracks(list);
    setTracks(list);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Abre el selector de archivos y agrega las canciones elegidas. Devuelve cuántas se agregaron. */
  const importFiles = useCallback(async (): Promise<number> => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled) return 0;
    const saved = await loadSaved();
    let added = 0;
    for (const asset of res.assets) {
      try {
        const { artist, title } = parseName(asset.name);
        const id = `local-${slug(artist)}-${slug(title)}`;
        if (saved.some((s) => s.id === id)) continue;
        const ext = (asset.name.match(/\.([a-zA-Z0-9]{2,5})$/)?.[1] ?? 'mp3').toLowerCase();
        const fileName = `${id}.${ext}`;
        const dest = new File(dir(), fileName);
        if (dest.exists) dest.delete();
        new File(asset.uri).copy(dest);
        saved.push({ id, fileName, title, artist });
        added++;
      } catch {
        // si un archivo falla, seguimos con los demás
      }
    }
    await persist(saved);
    await refresh();
    return added;
  }, [refresh]);

  const remove = useCallback(
    async (track: Track) => {
      const saved = await loadSaved();
      const item = saved.find((s) => s.id === track.id);
      if (item) {
        try {
          const f = new File(dir(), item.fileName);
          if (f.exists) f.delete();
        } catch {
          // ignorar
        }
      }
      await persist(saved.filter((s) => s.id !== track.id));
      await refresh();
    },
    [refresh],
  );

  return { tracks, importFiles, remove };
}
