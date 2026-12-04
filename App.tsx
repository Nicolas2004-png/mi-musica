import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { PlayerProvider, usePlayer } from './src/PlayerContext';
import { Artwork, MiniPlayer, NowPlaying, TabBar, TrackMenu, TrackRow } from './src/ui';
import { Artist, Track } from './src/tracks';
import { Playlist, loadOnboarded, saveOnboarded } from './src/storage';
import { GENRES, Genre } from './src/genres';
import {
  artistTracks,
  artistsByGenre,
  tracksByGenre,
  popularArtists,
  popularTracks,
  searchArtists,
  searchTracks,
} from './src/jamendo';
import { colors, coverColors, insets } from './src/theme';
import { useLocalMusic } from './src/localMusic';

type Tab = 'home' | 'search' | 'library';

// Pantallas que se abren encima de las pestañas (se pueden apilar).
type ViewItem = { kind: 'artist'; artist: Artist } | { kind: 'genre'; genre: Genre };

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Inicio', icon: '⌂' },
  { key: 'search', label: 'Buscar', icon: '⌕' },
  { key: 'library', label: 'Tu biblioteca', icon: '☰' },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/* ---------- Carga de datos de internet ---------- */
function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  // error = texto del error (null si todo va bien)
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: true,
    error: null,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch(
        (e) =>
          alive &&
          setState((s) => ({
            data: s.data,
            loading: false,
            error: e instanceof Error ? e.message : 'Error desconocido',
          })),
      );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}

function ErrorBox({ onRetry, detail }: { onRetry: () => void; detail?: string | null }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>
        No se pudo cargar la música. Tus canciones descargadas siguen disponibles en “Descargas”.
      </Text>
      {!!detail && <Text style={styles.errorDetail}>Detalle: {detail}</Text>}
      <Pressable onPress={onRetry} style={styles.retryBtn}>
        <Text style={styles.retryText}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

function Loading() {
  return <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} />;
}

/* ---------- Tarjeta circular de artista ---------- */
function ArtistCard({
  artist,
  size = 112,
  onPress,
}: {
  artist: Artist;
  size?: number;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.artistCard, { width: size + 8 }]}>
      <Artwork seed={`artist-${artist.id}`} size={size} radius={size / 2} uri={artist.image} />
      <Text style={styles.artistName} numberOfLines={2}>
        {artist.name}
      </Text>
    </Pressable>
  );
}

function ArtistRow({
  title,
  artists,
  onOpen,
}: {
  title: string;
  artists: Artist[];
  onOpen: (a: Artist) => void;
}) {
  if (artists.length === 0) return null;
  return (
    <View>
      <Text style={styles.section}>{title}</Text>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={artists}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ paddingHorizontal: 12 }}
        renderItem={({ item }) => <ArtistCard artist={item} onPress={() => onOpen(item)} />}
      />
    </View>
  );
}

/* ---------- Botones "Reproducir" y "Aleatorio" ---------- */
function PlayButtons({ tracks }: { tracks: Track[] }) {
  const { playQueue, shuffle, toggleShuffle } = usePlayer();
  const disabled = tracks.length === 0;
  return (
    <View style={styles.playButtons}>
      <Pressable
        disabled={disabled}
        onPress={() => playQueue(tracks, 0)}
        style={[styles.bigBtn, disabled && { opacity: 0.4 }]}
      >
        <Text style={styles.bigBtnText}>Reproducir</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={() => {
          if (!shuffle) toggleShuffle();
          playQueue(tracks, Math.floor(Math.random() * tracks.length));
        }}
        style={[styles.bigBtn, disabled && { opacity: 0.4 }]}
      >
        <Text style={styles.bigBtnText}>Aleatorio</Text>
      </Pressable>
    </View>
  );
}

/* ---------- Tarjeta para buscar/instalar actualizaciones ---------- */
function UpdateCard() {
  const [busy, setBusy] = useState(false);

  const check = async () => {
    if (!Updates.isEnabled) {
      Alert.alert(
        'Actualizaciones',
        'Las actualizaciones automáticas solo funcionan en la app instalada, no en Expo Go ni en modo desarrollo.',
      );
      return;
    }
    setBusy(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        Alert.alert('Todo al día', 'Ya tienes la última versión.');
      } else {
        await Updates.fetchUpdateAsync();
        Alert.alert('Actualización lista', 'Reinicia la app para usar la nueva versión.', [
          { text: 'Más tarde', style: 'cancel' },
          { text: 'Reiniciar ahora', onPress: () => Updates.reloadAsync() },
        ]);
      }
    } catch {
      Alert.alert('No se pudo comprobar', 'Revisa tu conexión a internet e inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const version = Updates.isEnabled && Updates.updateId ? Updates.updateId.slice(0, 8) : 'desarrollo';

  return (
    <View style={styles.updateCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.updateTitle}>Actualizaciones</Text>
        <Text style={styles.updateSub}>Versión: {version}</Text>
      </View>
      <Pressable onPress={check} disabled={busy} style={styles.updateBtn}>
        {busy ? (
          <ActivityIndicator color={colors.bg} />
        ) : (
          <Text style={styles.updateBtnText}>Buscar</Text>
        )}
      </Pressable>
    </View>
  );
}

function Attribution() {
  return (
    <Text style={styles.attribution}>
      Música de Jamendo, con licencias Creative Commons. Cada canción pertenece a su autor.
    </Text>
  );
}

/* ---------- Inicio ---------- */
function HomeScreen({
  onMore,
  onSearch,
  onOpenArtist,
  onOpenGenre,
  onSettings,
}: {
  onMore: (t: Track) => void;
  onSettings: () => void;
  onSearch: () => void;
  onOpenArtist: (a: Artist) => void;
  onOpenGenre: (g: Genre) => void;
}) {
  const { currentTrack, playQueue, recent, followed, isPlaying, togglePlay } = usePlayer();

  const popular = useAsync(() => popularTracks(30), []);
  const artists = useAsync(() => popularArtists(20), []);

  // "Para ti": canciones de los artistas que sigues, mezcladas.
  const followedKey = followed.map((a) => a.id).join(',');
  const forYouState = useAsync(async () => {
    if (followed.length === 0) return [] as Track[];
    const lists = await Promise.all(
      followed.slice(0, 6).map((a) => artistTracks(a.id, 10).catch(() => [] as Track[])),
    );
    const out: Track[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      for (const list of lists) {
        const t = list[i];
        if (t && !seen.has(t.id)) {
          seen.add(t.id);
          out.push(t);
        }
      }
    }
    return out.slice(0, 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followedKey]);

  const popularList = popular.data ?? [];
  const forYou = forYouState.data ?? [];

  // Accesos rápidos (2 columnas): tus artistas y lo último que escuchaste, mezclados.
  type Quick = { key: string; label: string; seed: string; image?: string; round: boolean; run: () => void };
  const quick: Quick[] = [];
  const artistsQ = followed.slice(0, 3);
  const recentQ = (recent.length > 0 ? recent : forYou.length > 0 ? forYou : popularList).slice(0, 6);
  artistsQ.forEach((a) =>
    quick.push({
      key: `a-${a.id}`,
      label: a.name,
      seed: `artist-${a.id}`,
      image: a.image,
      round: true,
      run: () => onOpenArtist(a),
    }),
  );
  recentQ.forEach((t, i) => {
    if (quick.length >= 6) return;
    quick.push({
      key: `t-${t.id}`,
      label: t.title,
      seed: t.id,
      image: t.image,
      round: false,
      run: () => playQueue(recentQ, i),
    });
  });

  const [filter, setFilter] = useState<'all' | 'foryou' | 'recent' | 'popular'>('all');
  const show = (k: 'foryou' | 'recent' | 'popular') => filter === 'all' || filter === k;
  const FILTERS: { key: typeof filter; label: string }[] = [
    { key: 'all', label: 'Todo' },
    { key: 'foryou', label: 'Para ti' },
    { key: 'recent', label: 'Recientes' },
    { key: 'popular', label: 'Popular' },
  ];

  // Artistas populares que todavía no sigues.
  const suggested = (artists.data ?? []).filter((a) => !followed.some((f) => f.id === a.id));

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <View style={styles.homeTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>{greeting()}</Text>
          <Text style={styles.helloSub}>¿Qué quieres escuchar hoy?</Text>
        </View>
        <Pressable onPress={onSettings} style={styles.gearBtn} hitSlop={8}>
          <Text style={styles.gearIcon}>⚙\uFE0E</Text>
        </Pressable>
        <Pressable onPress={onSearch} style={styles.searchBtn} hitSlop={8}>
          <Text style={styles.searchBtnIcon}>⌕</Text>
          <Text style={styles.searchBtnText}>Buscar</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 14 }}
      >
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterChip, filter === f.key && styles.filterChipOn]}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextOn]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {filter === 'all' && quick.length > 0 && (
        <View style={styles.quickGrid}>
          {quick.map((q) => (
            <Pressable key={q.key} onPress={q.run} style={styles.quickTile}>
              <View style={styles.quickInner}>
                <Artwork seed={q.seed} size={52} radius={q.round ? 26 : 0} uri={q.image} />
                <Text style={styles.quickText} numberOfLines={2}>
                  {q.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {popular.loading && !popular.data && <Loading />}
      {popular.error && !popular.data && (
        <ErrorBox onRetry={popular.reload} detail={popular.error} />
      )}

      {filter === 'all' && <Text style={styles.section}>Explora por género</Text>}
      {filter === 'all' && (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {GENRES.map((g) => (
          <Pressable key={g.key} onPress={() => onOpenGenre(g)} style={styles.chip}>
            <Text style={styles.chipText}>{g.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      )}

      {filter === 'all' && <ArtistRow title="Tus artistas" artists={followed} onOpen={onOpenArtist} />}

      {filter === 'all' && followed.length === 0 && suggested.length > 0 && (
        <Text style={styles.hint}>Toca un artista para escuchar su música y seguirlo.</Text>
      )}
      {filter === 'all' && (
        <ArtistRow
          title={followed.length === 0 ? 'Elige tus artistas' : 'Artistas populares'}
          artists={suggested}
          onOpen={onOpenArtist}
        />
      )}

      {show('foryou') && forYou.length > 0 && (
        <View>
          <Text style={styles.section}>Para ti</Text>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={forYou}
            keyExtractor={(t) => `foryou-${t.id}`}
            contentContainerStyle={{ paddingHorizontal: 12 }}
            renderItem={({ item, index }) => (
              <Pressable style={styles.card} onPress={() => playQueue(forYou, index)}>
                <Artwork seed={item.id} size={160} radius={6} uri={item.image} />
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {item.artist}
                </Text>
              </Pressable>
            )}
          />
        </View>
      )}

      {show('recent') && recent.length > 0 && (
        <View>
          <Text style={styles.section}>Escuchadas recientemente</Text>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={recent}
            keyExtractor={(t) => `recent-${t.id}`}
            contentContainerStyle={{ paddingHorizontal: 12 }}
            renderItem={({ item, index }) => (
              <Pressable style={styles.card} onPress={() => playQueue(recent, index)}>
                <Artwork seed={item.id} size={160} radius={6} uri={item.image} />
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {item.artist}
                </Text>
              </Pressable>
            )}
          />
        </View>
      )}

      {show('popular') && popularList.length > 0 && (
        <View>
          <Text style={styles.section}>Lo más escuchado esta semana</Text>
          {popularList.map((item, index) => (
            <TrackRow
              key={item.id}
              track={item}
              active={item.id === currentTrack?.id}
              onPress={() => playQueue(popularList, index)}
              onMore={() => onMore(item)}
            />
          ))}
        </View>
      )}

      <Attribution />
      <View style={{ height: 16 }} />
    </ScrollView>
  );
}

/* ---------- Buscar (artistas y canciones) ---------- */
function SearchScreen({
  onMore,
  onOpenArtist,
  onOpenGenre,
}: {
  onMore: (t: Track) => void;
  onOpenArtist: (a: Artist) => void;
  onOpenGenre: (g: Genre) => void;
}) {
  const { currentTrack, playQueue, followed } = usePlayer();
  const mine = useLocalMusic();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{
    loading: boolean;
    error: string | null;
    artists: Artist[];
    tracks: Track[];
  }>({ loading: false, error: null, artists: [], tracks: [] });
  const requestRef = useRef(0);

  const popular = useAsync(() => popularArtists(18), []);

  useEffect(() => {
    const q = query.trim();
    const id = ++requestRef.current;
    if (q.length < 2) {
      setResult({ loading: false, error: null, artists: [], tracks: [] });
      return;
    }
    setResult((r) => ({ ...r, loading: true, error: null }));
    const timer = setTimeout(async () => {
      const [a, t] = await Promise.allSettled([searchArtists(q), searchTracks(q)]);
      if (id !== requestRef.current) return; // llegó una búsqueda más nueva
      const reason = a.status === 'rejected' ? a.reason : t.status === 'rejected' ? t.reason : null;
      setResult({
        loading: false,
        error:
          a.status === 'rejected' && t.status === 'rejected'
            ? reason instanceof Error
              ? reason.message
              : 'Error desconocido'
            : null,
        artists: a.status === 'fulfilled' ? a.value : [],
        tracks: t.status === 'fulfilled' ? t.value : [],
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  const searching = query.trim().length >= 2;

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Artistas o canciones"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        clearButtonMode="while-editing"
        autoCorrect={false}
        returnKeyType="search"
      />

      {!searching && (
        <View>
          <ArtistRow title="Tus artistas" artists={followed} onOpen={onOpenArtist} />
          <Text style={styles.section}>Explorar por género</Text>
          <View style={styles.genreGrid}>
            {GENRES.map((g) => {
              const [base, glow] = coverColors(`genre-${g.key}`);
              return (
                <Pressable
                  key={g.key}
                  onPress={() => onOpenGenre(g)}
                  style={[styles.genreTile, { backgroundColor: base }]}
                >
                  <View style={[styles.genreGlow, { backgroundColor: glow }]} />
                  <Text style={styles.genreText} numberOfLines={2}>
                    {g.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.section}>Artistas populares</Text>
          {popular.loading && !popular.data && <Loading />}
          {popular.error && !popular.data && (
            <ErrorBox onRetry={popular.reload} detail={popular.error} />
          )}
          <View style={styles.artistGrid}>
            {(popular.data ?? []).map((a) => (
              <ArtistCard key={a.id} artist={a} size={92} onPress={() => onOpenArtist(a)} />
            ))}
          </View>
        </View>
      )}

      {searching &&
        (() => {
          const n = query.trim().toLowerCase();
          const mineHits = mine.tracks.filter((t) =>
            `${t.artist} ${t.title}`.toLowerCase().includes(n),
          );
          if (mineHits.length === 0) return null;
          return (
            <View>
              <Text style={styles.section}>En tu música</Text>
              {mineHits.map((item, index) => (
                <TrackRow
                  key={item.id}
                  track={item}
                  active={item.id === currentTrack?.id}
                  onPress={() => playQueue(mineHits, index)}
                  onMore={() => onMore(item)}
                />
              ))}
            </View>
          );
        })()}

      {searching && result.loading && <Loading />}
      {searching && result.error && (
        <ErrorBox onRetry={() => setQuery((q) => q + ' ')} detail={result.error} />
      )}

      {searching && !result.loading && !result.error && (
        <View>
          <ArtistRow title="Artistas" artists={result.artists} onOpen={onOpenArtist} />
          {result.tracks.length > 0 && <Text style={styles.section}>Canciones</Text>}
          {result.tracks.map((item, index) => (
            <TrackRow
              key={item.id}
              track={item}
              active={item.id === currentTrack?.id}
              onPress={() => playQueue(result.tracks, index)}
              onMore={() => onMore(item)}
            />
          ))}
          {result.artists.length === 0 && result.tracks.length === 0 && (
            <Text style={styles.empty}>No se encontró nada para “{query.trim()}”.</Text>
          )}
        </View>
      )}
      <Attribution />
    </ScrollView>
  );
}

/* ---------- Página de un artista ---------- */
function ArtistScreen({
  artist,
  onBack,
  onMore,
}: {
  artist: Artist;
  onBack: () => void;
  onMore: (t: Track) => void;
}) {
  const { followed, toggleFollow, currentTrack, playQueue } = usePlayer();
  const tracks = useAsync(() => artistTracks(artist.id), [artist.id]);
  const list = tracks.data ?? [];
  const isFollowing = followed.some((a) => a.id === artist.id);

  return (
    <ScrollView>
      <Pressable onPress={onBack} hitSlop={12} style={styles.backRow}>
        <Text style={styles.back}>‹ Atrás</Text>
      </Pressable>

      <View style={styles.artistHero}>
        <Artwork seed={`artist-${artist.id}`} size={150} radius={75} uri={artist.image} />
        <Text style={styles.artistTitle} numberOfLines={2}>
          {artist.name}
        </Text>
        <Pressable
          onPress={() => toggleFollow(artist)}
          style={[styles.followBtn, isFollowing && styles.followBtnOn]}
        >
          <Text style={[styles.followText, isFollowing && { color: colors.text }]}>
            {isFollowing ? 'Siguiendo ✓' : 'Seguir'}
          </Text>
        </Pressable>
      </View>

      <PlayButtons tracks={list} />

      {tracks.loading && !tracks.data && <Loading />}
      {tracks.error && !tracks.data && <ErrorBox onRetry={tracks.reload} detail={tracks.error} />}
      {!tracks.loading && !tracks.error && list.length === 0 && (
        <Text style={styles.empty}>Este artista no tiene canciones disponibles.</Text>
      )}
      {list.map((item, index) => (
        <TrackRow
          key={item.id}
          track={item}
          active={item.id === currentTrack?.id}
          onPress={() => playQueue(list, index)}
          onMore={() => onMore(item)}
        />
      ))}
      <Attribution />
    </ScrollView>
  );
}

/* ---------- Página de un género ---------- */
function GenreScreen({
  genre,
  onBack,
  onOpenArtist,
  onMore,
}: {
  genre: Genre;
  onBack: () => void;
  onOpenArtist: (a: Artist) => void;
  onMore: (t: Track) => void;
}) {
  const { currentTrack, playQueue } = usePlayer();
  const artists = useAsync(() => artistsByGenre(genre.key, 20), [genre.key]);
  const tracks = useAsync(() => tracksByGenre(genre.key, 30), [genre.key]);
  const list = tracks.data ?? [];
  const [base, glow] = coverColors(`genre-${genre.key}`);

  return (
    <ScrollView>
      <Pressable onPress={onBack} hitSlop={12} style={styles.backRow}>
        <Text style={styles.back}>‹ Atrás</Text>
      </Pressable>

      <View style={[styles.genreBanner, { backgroundColor: base }]}>
        <View style={[styles.genreBannerGlow, { backgroundColor: glow }]} />
        <Text style={styles.genreBannerText}>{genre.label}</Text>
      </View>

      <PlayButtons tracks={list} />

      {(artists.loading || tracks.loading) && !artists.data && !tracks.data && <Loading />}
      {artists.error && tracks.error && !artists.data && !tracks.data && (
        <ErrorBox
          onRetry={() => {
            artists.reload();
            tracks.reload();
          }}
          detail={tracks.error}
        />
      )}

      <ArtistRow title={`Artistas de ${genre.label}`} artists={artists.data ?? []} onOpen={onOpenArtist} />

      {list.length > 0 && <Text style={styles.section}>Canciones</Text>}
      {list.map((item, index) => (
        <TrackRow
          key={item.id}
          track={item}
          active={item.id === currentTrack?.id}
          onPress={() => playQueue(list, index)}
          onMore={() => onMore(item)}
        />
      ))}

      {!artists.loading && !tracks.loading && !artists.error && !tracks.error &&
        list.length === 0 && (artists.data ?? []).length === 0 && (
          <Text style={styles.empty}>No hay música disponible de este género por ahora.</Text>
        )}
      <Attribution />
    </ScrollView>
  );
}

/* ---------- Listas de reproducción ---------- */
function PlaylistsScreen({ onMore }: { onMore: (t: Track) => void }) {
  const { playlists, createPlaylist, deletePlaylist, removeFromPlaylist, tracksOf, playQueue, currentTrack } =
    usePlayer();
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const open: Playlist | undefined = playlists.find((p) => p.id === openId);

  if (open) {
    const tracks = tracksOf(open);
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.detailHeader}>
          <Pressable onPress={() => setOpenId(null)} hitSlop={10}>
            <Text style={styles.back}>‹ Listas</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              Alert.alert('Eliminar lista', `¿Eliminar “${open.name}”?`, [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Eliminar',
                  style: 'destructive',
                  onPress: () => {
                    deletePlaylist(open.id);
                    setOpenId(null);
                  },
                },
              ])
            }
            hitSlop={10}
          >
            <Text style={[styles.back, { color: colors.danger }]}>Eliminar</Text>
          </Pressable>
        </View>
        <View style={styles.detailCover}>
          <Artwork seed={open.id} size={170} radius={16} uri={tracks[0]?.image} />
          <Text style={styles.detailTitle} numberOfLines={2}>
            {open.name}
          </Text>
          <Text style={styles.detailSub}>{tracks.length} canciones</Text>
        </View>
        <PlayButtons tracks={tracks} />
        {tracks.length === 0 ? (
          <Text style={styles.empty}>
            Esta lista está vacía. En “Inicio” o “Buscar” pulsa ••• para agregar canciones.
          </Text>
        ) : (
          <FlatList
            data={tracks}
            keyExtractor={(t) => t.id}
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                active={item.id === currentTrack?.id}
                onPress={() => playQueue(tracks, index)}
                onMore={() =>
                  Alert.alert(item.title, undefined, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Más opciones', onPress: () => onMore(item) },
                    {
                      text: 'Quitar de la lista',
                      style: 'destructive',
                      onPress: () => removeFromPlaylist(open.id, item.id),
                    },
                  ])
                }
              />
            )}
          />
        )}
      </View>
    );
  }

  const submit = () => {
    createPlaylist(name);
    setName('');
  };

  return (
    <FlatList
      data={playlists}
      keyExtractor={(p) => p.id}
      numColumns={2}
      columnWrapperStyle={{ paddingHorizontal: 12 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.newRow}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nombre de la nueva lista"
            placeholderTextColor={colors.textMuted}
            style={[styles.search, { flex: 1, marginHorizontal: 0 }]}
            onSubmitEditing={submit}
          />
          <Pressable style={styles.createBtn} onPress={submit}>
            <Text style={styles.createText}>Crear</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Aún no tienes listas de reproducción.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.gridItem} onPress={() => setOpenId(item.id)}>
          <Artwork seed={item.id} size={150} radius={12} uri={tracksOf(item)[0]?.image} />
          <Text style={styles.gridTitle} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.gridSub}>{item.trackIds.length} canciones</Text>
        </Pressable>
      )}
    />
  );
}

/* ---------- Descargas (modo sin conexión) ---------- */
function DownloadsScreen({ onMore }: { onMore: (t: Track) => void }) {
  const { savedTracks, currentTrack, playQueue } = usePlayer();
  const offline = savedTracks();

  return (
    <FlatList
      data={offline}
      keyExtractor={(t) => t.id}
      ListHeaderComponent={
        <View>
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>Escucha sin conexión</Text>
            <Text style={styles.offlineSub}>
              {offline.length} canciones descargadas. Suenan sin internet y sin gastar datos.
              Algunos autores no permiten descargar su música; esas solo se escuchan en línea.
            </Text>
          </View>
          {offline.length > 0 && <PlayButtons tracks={offline} />}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>
          Todavía no has descargado canciones. Pulsa ••• en una canción y elige “Descargar”.
        </Text>
      }
      renderItem={({ item, index }) => (
        <TrackRow
          track={item}
          active={item.id === currentTrack?.id}
          onPress={() => playQueue(offline, index)}
          onMore={() => onMore(item)}
        />
      )}
    />
  );
}

/* ---------- Mis canciones: música propia, agrupada por artista ---------- */
function MyMusicScreen({ onMore }: { onMore: (t: Track) => void }) {
  const { currentTrack, playQueue } = usePlayer();
  const { tracks, importFiles, remove } = useLocalMusic();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    try {
      const n = await importFiles();
      if (n > 0) Alert.alert('Listo', `Se agregaron ${n} canciones.`);
    } catch {
      Alert.alert('No se pudo importar', 'Inténtalo de nuevo con otro archivo de audio.');
    } finally {
      setBusy(false);
    }
  };

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? tracks.filter((t) => `${t.artist} ${t.title}`.toLowerCase().includes(needle))
    : tracks;
  const sorted = [...shown].sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));
  const artistNames = Array.from(new Set(sorted.map((t) => t.artist)));

  return (
    <FlatList
      data={sorted}
      keyExtractor={(t) => t.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View>
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>Tu música, en tu teléfono</Text>
            <Text style={styles.offlineSub}>
              Agrega tus mp3 (por ejemplo, de Metallica). Si el archivo se llama “Artista - Canción.mp3”,
              la app separa el artista y la canción sola. Suenan sin internet.
            </Text>
          </View>
          <Pressable onPress={add} disabled={busy} style={[styles.bigBtn, { marginHorizontal: 16 }]}>
            {busy ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Text style={styles.bigBtnText}>＋  Agregar canciones</Text>
            )}
          </Pressable>
          {tracks.length > 0 && (
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Buscar artista o canción en tu música"
              placeholderTextColor={colors.textMuted}
              style={[styles.search, { marginTop: 12 }]}
            />
          )}
          {artistNames.length > 0 && (
            <Text style={styles.hint}>
              {artistNames.length} artistas · {sorted.length} canciones
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>
          {tracks.length === 0
            ? 'Aún no has agregado canciones.'
            : 'No hay resultados en tu música.'}
        </Text>
      }
      renderItem={({ item, index }) => (
        <TrackRow
          track={item}
          active={item.id === currentTrack?.id}
          onPress={() => playQueue(sorted, index)}
          onMore={() =>
            Alert.alert(item.title, item.artist, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Agregar a una lista', onPress: () => onMore(item) },
              { text: 'Quitar de mi música', style: 'destructive', onPress: () => remove(item) },
            ])
          }
        />
      )}
    />
  );
}

/* ---------- Tu biblioteca: listas, artistas y descargas ---------- */
function LibraryScreen({
  onMore,
  onOpenArtist,
}: {
  onMore: (t: Track) => void;
  onOpenArtist: (a: Artist) => void;
}) {
  const { followed } = usePlayer();
  const [section, setSection] = useState<'lists' | 'mine' | 'artists' | 'downloads'>('lists');
  const SECTIONS: { key: typeof section; label: string }[] = [
    { key: 'lists', label: 'Listas' },
    { key: 'mine', label: 'Mis canciones' },
    { key: 'artists', label: 'Artistas' },
    { key: 'downloads', label: 'Descargas' },
  ];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}
      >
        {SECTIONS.map((x) => (
          <Pressable
            key={x.key}
            onPress={() => setSection(x.key)}
            style={[styles.filterChip, section === x.key && styles.filterChipOn]}
          >
            <Text style={[styles.filterText, section === x.key && styles.filterTextOn]}>
              {x.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flex: 1 }}>
        {section === 'lists' && <PlaylistsScreen onMore={onMore} />}
        {section === 'mine' && <MyMusicScreen onMore={onMore} />}
        {section === 'downloads' && <DownloadsScreen onMore={onMore} />}
        {section === 'artists' && (
          <FlatList
            data={followed}
            keyExtractor={(a) => a.id}
            ListEmptyComponent={
              <Text style={styles.empty}>
                Aún no sigues a ningún artista. Búscalos en “Buscar” y pulsa Seguir.
              </Text>
            }
            renderItem={({ item }) => <ArtistRow2 artist={item} onPress={() => onOpenArtist(item)} />}
          />
        )}
      </View>
    </View>
  );
}

function ArtistRow2({ artist, onPress }: { artist: Artist; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.libArtist}>
      <Artwork seed={`artist-${artist.id}`} size={56} radius={28} uri={artist.image} />
      <View style={{ marginLeft: 14, flex: 1 }}>
        <Text style={styles.libArtistName} numberOfLines={1}>
          {artist.name}
        </Text>
        <Text style={styles.libArtistSub}>Artista</Text>
      </View>
    </Pressable>
  );
}

/* ---------- Configuración ---------- */
function SettingsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { savedTracks, removeDownloaded, followed, toggleFollow } = usePlayer();
  const offline = savedTracks();
  const version = Updates.isEnabled && Updates.updateId ? Updates.updateId.slice(0, 8) : 'desarrollo';

  const clearDownloads = () =>
    Alert.alert('Quitar descargas', `¿Borrar las ${offline.length} canciones descargadas?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => offline.forEach((t) => removeDownloaded(t)) },
    ]);
  const unfollowAll = () =>
    Alert.alert('Dejar de seguir', `¿Dejar de seguir a ${followed.length} artistas?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', style: 'destructive', onPress: () => followed.forEach((a) => toggleFollow(a)) },
    ]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.setTop}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.setBack}>‹</Text>
          </Pressable>
          <Text style={styles.setTitle}>Configuración</Text>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <Text style={styles.setSection}>Actualizaciones</Text>
          <UpdateCard />

          <Text style={styles.setSection}>Tu contenido</Text>
          <Pressable
            style={[styles.setItem, offline.length === 0 && { opacity: 0.4 }]}
            disabled={offline.length === 0}
            onPress={clearDownloads}
          >
            <Text style={styles.setItemText}>Quitar todas las descargas</Text>
            <Text style={styles.setItemSub}>{offline.length}</Text>
          </Pressable>
          <Pressable
            style={[styles.setItem, followed.length === 0 && { opacity: 0.4 }]}
            disabled={followed.length === 0}
            onPress={unfollowAll}
          >
            <Text style={styles.setItemText}>Dejar de seguir a todos los artistas</Text>
            <Text style={styles.setItemSub}>{followed.length}</Text>
          </Pressable>

          <Text style={styles.setSection}>Acerca de</Text>
          <View style={styles.setItem}>
            <Text style={styles.setItemText}>Versión</Text>
            <Text style={styles.setItemSub}>{version}</Text>
          </View>
          <View style={styles.setItem}>
            <Text style={styles.setItemText}>Licencia</Text>
            <Text style={styles.setItemSub}>MIT · código libre</Text>
          </View>
          <Attribution />
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ---------- Crear lista (botón "Crear" del centro) ---------- */
function CreateListModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { createPlaylist } = usePlayer();
  const [name, setName] = useState('');
  const submit = () => {
    createPlaylist(name.trim() || 'Mi lista');
    setName('');
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBack} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <Text style={styles.modalTitle}>Nueva lista de reproducción</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nombre de la lista"
            placeholderTextColor={colors.textMuted}
            style={styles.modalInput}
            autoFocus
            onSubmitEditing={submit}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <Pressable onPress={onClose} style={styles.modalBtnGhost}>
              <Text style={styles.modalBtnGhostText}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={submit} style={styles.modalBtn}>
              <Text style={styles.modalBtnText}>Crear</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ---------- Primera vez: elegir artistas (estilo Spotify) ---------- */
const MIN_PICK = 3;

function ArtistPicker({
  onDone,
  onSkip,
}: {
  onDone: (artists: Artist[]) => void;
  onSkip: () => void;
}) {
  const [genre, setGenre] = useState<string | null>(null); // null = todos
  const [selected, setSelected] = useState<Artist[]>([]);

  const list = useAsync(
    () => (genre ? artistsByGenre(genre, 24) : popularArtists(30)),
    [genre],
  );

  const toggle = (a: Artist) =>
    setSelected((s) => (s.some((x) => x.id === a.id) ? s.filter((x) => x.id !== a.id) : [...s, a]));

  const missing = MIN_PICK - selected.length;
  const ready = missing <= 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.pickTop}>
        <Text style={styles.pickCount}>
          {selected.length > 0 ? `${selected.length} elegidos` : ''}
        </Text>
        <Pressable onPress={onSkip} hitSlop={12}>
          <Text style={styles.back}>Omitir</Text>
        </Pressable>
      </View>

      <Text style={styles.pickTitle}>Elige tus artistas favoritos</Text>
      <Text style={styles.pickSub}>
        Elige {MIN_PICK} o más para personalizar tu inicio. Podrás cambiarlo cuando quieras.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 12 }}
      >
        <Pressable
          onPress={() => setGenre(null)}
          style={[styles.chip, genre === null && styles.chipOn]}
        >
          <Text style={[styles.chipText, genre === null && styles.chipTextOn]}>Todos</Text>
        </Pressable>
        {GENRES.map((g) => (
          <Pressable
            key={g.key}
            onPress={() => setGenre(g.key)}
            style={[styles.chip, genre === g.key && styles.chipOn]}
          >
            <Text style={[styles.chipText, genre === g.key && styles.chipTextOn]}>{g.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={{ flex: 1 }}>
        {list.loading && !list.data && <Loading />}
        {list.error && !list.data && <ErrorBox onRetry={list.reload} detail={list.error} />}
        {!list.loading && !list.error && (list.data ?? []).length === 0 && (
          <Text style={styles.empty}>No hay artistas de este género por ahora.</Text>
        )}
        <FlatList
          data={list.data ?? []}
          keyExtractor={(a) => a.id}
          numColumns={3}
          contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 12 }}
          renderItem={({ item }) => {
            const on = selected.some((x) => x.id === item.id);
            return (
              <Pressable onPress={() => toggle(item)} style={styles.pickItem}>
                <View style={[styles.pickRing, on && { borderColor: colors.accent }]}>
                  <Artwork
                    seed={`artist-${item.id}`}
                    size={88}
                    radius={44}
                    uri={item.image}
                  />
                  {on && (
                    <View style={styles.pickCheck}>
                      <Text style={styles.pickCheckText}>✓</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.artistName} numberOfLines={2}>
                  {item.name}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      <Pressable
        onPress={() => onDone(selected)}
        disabled={!ready}
        style={[styles.pickCta, !ready && { opacity: 0.4 }]}
      >
        <Text style={styles.pickCtaText}>
          {ready ? 'Listo' : `Elige ${missing} más`}
        </Text>
      </Pressable>
    </View>
  );
}

/* ---------- Pantalla principal ---------- */
function Main() {
  const [tab, setTab] = useState<Tab>('home');
  const [full, setFull] = useState(false);
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [stack, setStack] = useState<ViewItem[]>([]);
  const top = stack[stack.length - 1];

  const openArtist = (artist: Artist) => setStack((s) => [...s, { kind: 'artist', artist }]);
  const openGenre = (genre: Genre) => setStack((s) => [...s, { kind: 'genre', genre }]);
  const back = () => setStack((s) => s.slice(0, -1));

  // El botón "atrás" de Android cierra la pantalla de artista o de género.
  const hasStack = stack.length > 0;
  useEffect(() => {
    if (!hasStack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStack((s) => s.slice(0, -1));
      return true;
    });
    return () => sub.remove();
  }, [hasStack]);

  const titles: Record<Tab, string | null> = {
    home: null,
    search: 'Buscar',
    library: 'Tu biblioteca',
  };
  const title = top ? null : titles[tab];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {title && <Text style={styles.header}>{title}</Text>}

      <View style={{ flex: 1 }}>
        {top?.kind === 'artist' ? (
          <ArtistScreen
            key={`artist-${top.artist.id}`}
            artist={top.artist}
            onBack={back}
            onMore={setMenuTrack}
          />
        ) : top?.kind === 'genre' ? (
          <GenreScreen
            key={`genre-${top.genre.key}`}
            genre={top.genre}
            onBack={back}
            onOpenArtist={openArtist}
            onMore={setMenuTrack}
          />
        ) : (
          <>
            {tab === 'home' && (
              <HomeScreen
                onMore={setMenuTrack}
                onSearch={() => setTab('search')}
                onOpenArtist={openArtist}
                onOpenGenre={openGenre}
                onSettings={() => setSettings(true)}
              />
            )}
            {tab === 'search' && (
              <SearchScreen
                onMore={setMenuTrack}
                onOpenArtist={openArtist}
                onOpenGenre={openGenre}
              />
            )}
            {tab === 'library' && (
              <LibraryScreen onMore={setMenuTrack} onOpenArtist={openArtist} />
            )}
          </>
        )}
      </View>

      <MiniPlayer onOpen={() => setFull(true)} />
      <TabBar
        tabs={TABS}
        active={tab}
        onChange={(t) => {
          setStack([]);
          setTab(t);
        }}
        onCreate={() => setCreating(true)}
      />
      <SettingsModal visible={settings} onClose={() => setSettings(false)} />
      <CreateListModal visible={creating} onClose={() => setCreating(false)} />

      <NowPlaying visible={full} onClose={() => setFull(false)} />
      <TrackMenu track={menuTrack} onClose={() => setMenuTrack(null)} />
    </View>
  );
}

// Decide qué mostrar al abrir: el selector de artistas (solo la primera vez) o la app.
function Root() {
  const { followMany } = usePlayer();
  // undefined = cargando
  const [onboarded, setOnboarded] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    loadOnboarded().then(setOnboarded);
  }, []);

  if (onboarded === undefined) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!onboarded) {
    const finish = (artists: Artist[]) => {
      if (artists.length > 0) followMany(artists);
      saveOnboarded();
      setOnboarded(true);
    };
    return <ArtistPicker onDone={finish} onSkip={() => finish([])} />;
  }

  return <Main />;
}

export default function App() {
  return (
    <PlayerProvider>
      <Root />
    </PlayerProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: insets.top },
  header: {
    color: colors.text,
    fontSize: 34,
    fontWeight: '800',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  empty: { color: colors.textMuted, padding: 24, textAlign: 'center', lineHeight: 20 },
  hint: { color: colors.textMuted, fontSize: 13, paddingHorizontal: 16, marginTop: 18 },
  section: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 10,
  },
  attribution: {
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },

  errorBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
  },
  errorText: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  errorDetail: { color: colors.danger, fontSize: 12, lineHeight: 17, marginTop: 8 },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.text,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 9,
    marginTop: 12,
  },
  retryText: { color: colors.bg, fontWeight: '800' },

  // Artistas
  artistCard: { alignItems: 'center', marginHorizontal: 4, marginBottom: 12 },
  artistName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
    textAlign: 'center',
  },
  artistGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 },
  backRow: { paddingHorizontal: 16, paddingBottom: 4 },
  artistHero: { alignItems: 'center', paddingVertical: 12 },
  artistTitle: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 14,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  followBtn: {
    backgroundColor: colors.accent,
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 10,
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  followBtnOn: { backgroundColor: 'transparent', borderColor: colors.textMuted },
  followText: { color: '#000', fontSize: 15, fontWeight: '800' },

  // Inicio
  homeTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14 },
  hello: { color: colors.text, fontSize: 28, fontWeight: '800' },
  helloSub: { color: colors.textMuted, fontSize: 14, marginTop: 2 },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 6,
  },
  searchBtnIcon: { color: colors.text, fontSize: 20 },
  searchBtnText: { color: colors.text, fontSize: 14, fontWeight: '700' },

  hero: {
    marginHorizontal: 16,
    borderRadius: 22,
    padding: 20,
    overflow: 'hidden',
    minHeight: 170,
    justifyContent: 'flex-end',
  },
  heroGlow: {
    position: 'absolute',
    top: -70,
    right: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.5,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heroTitle: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 6 },
  heroArtist: { color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: 2 },
  heroPlay: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 14,
  },
  heroPlayText: { color: '#111', fontWeight: '800', fontSize: 14 },

  card: { width: 140, marginHorizontal: 6 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
  cardSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },

  updateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    margin: 16,
  },
  updateTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  updateSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  updateBtn: {
    backgroundColor: colors.text,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 9,
    minWidth: 76,
    alignItems: 'center',
  },
  updateBtnText: { color: colors.bg, fontWeight: '800' },

  // Buscar
  search: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },

  playButtons: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 8 },
  bigBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  bigBtnText: { color: colors.accent, fontSize: 16, fontWeight: '700' },

  newRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 4 },
  createBtn: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingHorizontal: 18,
    marginBottom: 12,
    justifyContent: 'center',
  },
  createText: { color: '#000', fontWeight: '700' },
  gridItem: { flex: 1, padding: 6, marginBottom: 12 },
  gridTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 8 },
  gridSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },

  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  back: { color: colors.accent, fontSize: 16 },
  detailCover: { alignItems: 'center', paddingBottom: 14 },
  detailTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 12,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  detailSub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },

  offlineCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  offlineTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  offlineSub: { color: colors.textMuted, fontSize: 14, marginTop: 6, lineHeight: 20 },

  // Géneros
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipOn: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: colors.bg },
  genreGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  genreTile: {
    width: '46%',
    margin: '2%',
    height: 84,
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
  },
  genreGlow: {
    position: 'absolute',
    right: -22,
    bottom: -28,
    width: 84,
    height: 84,
    borderRadius: 42,
    opacity: 0.5,
  },
  genreText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  genreBanner: {
    marginHorizontal: 16,
    height: 120,
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    marginBottom: 14,
  },
  genreBannerGlow: {
    position: 'absolute',
    top: -50,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    opacity: 0.5,
  },
  genreBannerText: { color: '#fff', fontSize: 30, fontWeight: '800' },

  // Selector de artistas (primera vez)
  pickTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 32,
  },
  pickCount: { color: colors.textMuted, fontSize: 14 },
  pickTitle: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginTop: 16,
  },
  pickSub: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 16,
    marginTop: 6,
    marginBottom: 16,
  },
  pickItem: { width: '33.33%', alignItems: 'center', paddingHorizontal: 4, marginBottom: 16 },
  pickRing: { padding: 3, borderRadius: 50, borderWidth: 3, borderColor: 'transparent' },
  pickCheck: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickCheckText: { color: '#000', fontSize: 15, fontWeight: '900' },
  pickCta: {
    backgroundColor: colors.accent,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
    marginHorizontal: 24,
    marginBottom: insets.bottom,
    marginTop: 8,
  },
  gearBtn: { paddingHorizontal: 10, paddingVertical: 6, marginRight: 4 },
  gearIcon: { color: colors.text, fontSize: 22 },
  setTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  setBack: { color: colors.text, fontSize: 34, lineHeight: 34 },
  setTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  setSection: { color: colors.textMuted, fontSize: 13, fontWeight: '700', marginTop: 22, marginBottom: 8, paddingHorizontal: 16, textTransform: 'uppercase' },
  setItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
  setItemText: { color: colors.text, fontSize: 16, flex: 1 },
  setItemSub: { color: colors.textMuted, fontSize: 14 },
  pickCtaText: { color: '#000', fontSize: 17, fontWeight: '800' },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
  },
  filterChipOn: { backgroundColor: colors.green },
  filterText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  filterTextOn: { color: '#000' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, marginBottom: 6 },
  quickTile: {
    width: '50%',
    padding: 4,
  },
  quickInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 6,
    overflow: 'hidden',
  },
  quickText: {
    flex: 1,
    marginHorizontal: 10,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  libArtist: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  libArtistName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  libArtistSub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  modalBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 20 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalInput: {
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  modalBtn: { backgroundColor: colors.green, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  modalBtnText: { color: '#000', fontWeight: '800' },
  modalBtnGhost: { paddingHorizontal: 16, paddingVertical: 10 },
  modalBtnGhostText: { color: colors.textMuted, fontWeight: '700' },
});
