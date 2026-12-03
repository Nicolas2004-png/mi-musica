import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import {
  Artist,
  DEMO_TRACKS,
  Track,
  getTrack,
  knownTracks,
  loadPinnedTracks,
  registerTracks,
  savePinnedTracks,
} from './tracks';
import {
  Playlist,
  loadFollowed,
  loadPlaylists,
  loadRecent,
  saveFollowed,
  savePlaylists,
  saveRecent,
} from './storage';
import { downloadTrack, isDownloaded, localUri, removeDownload } from './downloads';

export type RepeatMode = 'off' | 'all' | 'one';

type PlayerContextValue = {
  // Estado de reproducción
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  isBuffering: boolean;
  position: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  // Controles
  playQueue: (tracks: Track[], startIndex: number) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  // Listas de reproducción
  playlists: Playlist[];
  createPlaylist: (name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (playlistId: string, track: Track) => void;
  removeFromPlaylist: (playlistId: string, trackId: string) => void;
  tracksOf: (playlist: Playlist) => Track[];
  // Historial de canciones escuchadas (la más reciente primero)
  recent: Track[];
  // Artistas que el usuario sigue
  followed: Artist[];
  toggleFollow: (artist: Artist) => void;
  followMany: (artists: Artist[]) => void;
  // Canciones guardadas en el dispositivo (incluye las descargadas)
  savedTracks: () => Track[];
  // Descargas (modo sin conexión)
  downloaded: Record<string, boolean>;
  downloading: Record<string, boolean>;
  download: (track: Track) => Promise<boolean>;
  removeDownloaded: (track: Track) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer debe usarse dentro de <PlayerProvider>');
  return ctx;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const recentLoadedRef = useRef(false);
  const [followed, setFollowed] = useState<Artist[]>([]);
  // Se vuelve true cuando ya se cargaron del dispositivo las canciones guardadas.
  const [registryReady, setRegistryReady] = useState(false);
  const [downloaded, setDownloaded] = useState<Record<string, boolean>>({});
  const [downloading, setDownloading] = useState<Record<string, boolean>>({});

  // Refs para que los callbacks siempre vean el valor más reciente.
  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<RepeatMode>('off');
  const historyRef = useRef<number[]>([]);
  const lockScreenActiveRef = useRef(false);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  // Audio en segundo plano y en modo silencio.
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  // Cargar listas guardadas y revisar qué canciones ya están descargadas.
  useEffect(() => {
    loadPlaylists().then(setPlaylists);
    loadFollowed().then((saved) =>
      // Mezcla lo guardado con lo que ya se haya seguido durante la carga.
      setFollowed((cur) => [...saved, ...cur.filter((c) => !saved.some((s) => s.id === c.id))]),
    );
    loadRecent().then((ids) => {
      // Mezcla lo guardado con lo que ya se haya reproducido durante la carga.
      setRecentIds((current) => [...current, ...ids.filter((id) => !current.includes(id))].slice(0, 12));
      recentLoadedRef.current = true;
    });
    // Primero se recuerdan los datos de las canciones guardadas; luego se revisa
    // cuáles tienen archivo descargado en el dispositivo.
    loadPinnedTracks().then(() => {
      registerTracks(DEMO_TRACKS);
      const found: Record<string, boolean> = {};
      for (const t of knownTracks()) if (isDownloaded(t)) found[t.id] = true;
      setDownloaded(found);
      setRegistryReady(true);
    });
  }, []);

  // Guardar el historial cuando cambia (una vez cargado el guardado anterior).
  useEffect(() => {
    if (recentLoadedRef.current) saveRecent(recentIds);
  }, [recentIds]);

  // Recordar los datos de las canciones que siguen en uso (listas, recientes y descargas).
  useEffect(() => {
    if (!registryReady) return;
    const used = new Set<string>(recentIds);
    for (const p of playlists) for (const id of p.trackIds) used.add(id);
    for (const id of Object.keys(downloaded)) used.add(id);
    savePinnedTracks(used);
  }, [registryReady, recentIds, playlists, downloaded]);

  const loadTrack = useCallback(
    (track: Track) => {
      setRecentIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 12));
      // Si está descargada, suena desde el archivo local (funciona sin internet).
      player.replace(localUri(track) ?? track.url);
      player.play();
      const metadata = { title: track.title, artist: track.artist };
      if (lockScreenActiveRef.current) {
        player.updateLockScreenMetadata(metadata);
      } else {
        player.setActiveForLockScreen(true, metadata);
        lockScreenActiveRef.current = true;
      }
    },
    [player],
  );

  const goTo = useCallback(
    (newIndex: number, pushHistory = true) => {
      const track = queueRef.current[newIndex];
      if (!track) return;
      if (pushHistory && indexRef.current >= 0) {
        historyRef.current.push(indexRef.current);
        if (historyRef.current.length > 100) historyRef.current.shift();
      }
      indexRef.current = newIndex;
      setIndex(newIndex);
      loadTrack(track);
    },
    [loadTrack],
  );

  const pickNextIndex = useCallback((): number | null => {
    const len = queueRef.current.length;
    if (len === 0) return null;
    const current = indexRef.current;
    if (shuffleRef.current && len > 1) {
      let candidate = current;
      while (candidate === current) candidate = Math.floor(Math.random() * len);
      return candidate;
    }
    return current + 1 < len ? current + 1 : null;
  }, []);

  const next = useCallback(() => {
    const nextIndex = pickNextIndex();
    // Al pulsar "siguiente" en la última canción, vuelve a la primera.
    goTo(nextIndex ?? 0);
  }, [goTo, pickNextIndex]);

  const previous = useCallback(() => {
    // Si ya avanzó más de 3 s, reinicia la canción actual.
    if (player.currentTime > 3) {
      player.seekTo(0);
      return;
    }
    const prev = historyRef.current.pop();
    if (prev !== undefined) {
      goTo(prev, false);
    } else {
      const len = queueRef.current.length;
      if (len === 0) return;
      goTo((indexRef.current - 1 + len) % len, false);
    }
  }, [goTo, player]);

  // Qué hacer cuando termina una canción.
  const lastFinishRef = useRef<string | null>(null);
  useEffect(() => {
    if (!status.didJustFinish) {
      lastFinishRef.current = null;
      return;
    }
    const key = `${indexRef.current}:${status.currentTime}`;
    if (lastFinishRef.current === key) return;
    lastFinishRef.current = key;

    if (repeatRef.current === 'one') {
      player.seekTo(0);
      player.play();
      return;
    }
    const nextIndex = pickNextIndex();
    if (nextIndex !== null) {
      goTo(nextIndex);
    } else if (repeatRef.current === 'all') {
      goTo(0);
    } else {
      // Fin de la lista sin repetir: detener y volver al inicio.
      player.pause();
      player.seekTo(0);
    }
  }, [status.didJustFinish, status.currentTime, player, goTo, pickNextIndex]);

  const playQueue = useCallback(
    (tracks: Track[], startIndex: number) => {
      if (tracks.length === 0) return;
      queueRef.current = tracks;
      setQueue(tracks);
      historyRef.current = [];
      indexRef.current = -1;
      goTo(startIndex, false);
    },
    [goTo],
  );

  const togglePlay = useCallback(() => {
    if (indexRef.current < 0) return;
    if (player.playing) player.pause();
    else player.play();
  }, [player]);

  const seekTo = useCallback(
    (seconds: number) => {
      player.seekTo(Math.max(0, seconds));
    },
    [player],
  );

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    [],
  );

  // --- Listas de reproducción ---
  const updatePlaylists = useCallback((updater: (prev: Playlist[]) => Playlist[]) => {
    setPlaylists((prev) => {
      const updated = updater(prev);
      savePlaylists(updated);
      return updated;
    });
  }, []);

  const createPlaylist = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      updatePlaylists((prev) => [
        ...prev,
        { id: `pl-${Date.now()}`, name: trimmed, trackIds: [] },
      ]);
    },
    [updatePlaylists],
  );

  const deletePlaylist = useCallback(
    (id: string) => updatePlaylists((prev) => prev.filter((p) => p.id !== id)),
    [updatePlaylists],
  );

  const addToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      registerTracks([track]);
      updatePlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId && !p.trackIds.includes(track.id)
            ? { ...p, trackIds: [...p.trackIds, track.id] }
            : p,
        ),
      );
    },
    [updatePlaylists],
  );

  const removeFromPlaylist = useCallback(
    (playlistId: string, trackId: string) =>
      updatePlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId
            ? { ...p, trackIds: p.trackIds.filter((t) => t !== trackId) }
            : p,
        ),
      ),
    [updatePlaylists],
  );

  const tracksOf = useCallback(
    (playlist: Playlist): Track[] =>
      playlist.trackIds.map(getTrack).filter((t): t is Track => !!t),
    [],
  );

  // --- Artistas seguidos ---
  const toggleFollow = useCallback((artist: Artist) => {
    setFollowed((prev) => {
      const updated = prev.some((a) => a.id === artist.id)
        ? prev.filter((a) => a.id !== artist.id)
        : [...prev, artist];
      saveFollowed(updated);
      return updated;
    });
  }, []);

  // Sigue a varios artistas a la vez (sin quitar a los que ya se seguían).
  const followMany = useCallback((artists: Artist[]) => {
    setFollowed((prev) => {
      const add = artists.filter((a) => !prev.some((p) => p.id === a.id));
      if (add.length === 0) return prev;
      const updated = [...prev, ...add];
      saveFollowed(updated);
      return updated;
    });
  }, []);

  const savedTracks = useCallback(
    (): Track[] => knownTracks().filter((t) => downloaded[t.id]),
    [downloaded],
  );

  // --- Descargas ---
  const download = useCallback(async (track: Track): Promise<boolean> => {
    registerTracks([track]);
    setDownloading((d) => ({ ...d, [track.id]: true }));
    try {
      await downloadTrack(track);
      setDownloaded((d) => ({ ...d, [track.id]: true }));
      return true;
    } catch {
      return false;
    } finally {
      setDownloading((d) => {
        const { [track.id]: _removed, ...rest } = d;
        return rest;
      });
    }
  }, []);

  const removeDownloaded = useCallback((track: Track) => {
    removeDownload(track);
    setDownloaded((d) => {
      const { [track.id]: _removed, ...rest } = d;
      return rest;
    });
  }, []);

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack: index >= 0 ? queue[index] ?? null : null,
      queue,
      isPlaying: status.playing,
      isBuffering: status.isBuffering,
      position: status.currentTime,
      duration: status.duration,
      shuffle,
      repeat,
      playQueue,
      togglePlay,
      next,
      previous,
      seekTo,
      toggleShuffle,
      cycleRepeat,
      playlists,
      createPlaylist,
      deletePlaylist,
      addToPlaylist,
      removeFromPlaylist,
      tracksOf,
      recent: recentIds.map(getTrack).filter((t): t is Track => !!t),
      followed,
      toggleFollow,
      followMany,
      savedTracks,
      downloaded,
      downloading,
      download,
      removeDownloaded,
    }),
    [
      index,
      queue,
      status.playing,
      status.isBuffering,
      status.currentTime,
      status.duration,
      shuffle,
      repeat,
      playQueue,
      togglePlay,
      next,
      previous,
      seekTo,
      toggleShuffle,
      cycleRepeat,
      playlists,
      createPlaylist,
      deletePlaylist,
      addToPlaylist,
      removeFromPlaylist,
      tracksOf,
      recentIds,
      registryReady,
      followed,
      toggleFollow,
      followMany,
      savedTracks,
      downloaded,
      downloading,
      download,
      removeDownloaded,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
