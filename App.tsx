import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { PlayerProvider, usePlayer } from './src/PlayerContext';
import { Artwork, MiniPlayer, NowPlaying, TabBar, TrackMenu, TrackRow } from './src/ui';
import { TRACKS, Track } from './src/tracks';
import { Playlist } from './src/storage';
import { Profile, loadProfile, saveProfile } from './src/profile';
import { Onboarding } from './src/Onboarding';
import { colors, coverColors, insets } from './src/theme';

type Tab = 'home' | 'search' | 'playlists' | 'downloads';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Inicio', icon: '⌂' },
  { key: 'search', label: 'Buscar', icon: '⌕' },
  { key: 'playlists', label: 'Listas', icon: '☰' },
  { key: 'downloads', label: 'Descargas', icon: '↓' },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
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
        <Text style={styles.bigBtnText}>▶  Reproducir</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={() => {
          if (!shuffle) toggleShuffle();
          playQueue(tracks, Math.floor(Math.random() * tracks.length));
        }}
        style={[styles.bigBtn, disabled && { opacity: 0.4 }]}
      >
        <Text style={styles.bigBtnText}>🔀  Aleatorio</Text>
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

/* ---------- Inicio ---------- */
/* ---------- Tarjeta de perfil ---------- */
function ProfileCard({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  return (
    <View style={[styles.updateCard, { marginBottom: 0 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.updateTitle}>{profile.name}</Text>
        <Text style={styles.updateSub} numberOfLines={2}>
          {profile.age} años · Artistas: {profile.artists.join(', ')}
        </Text>
      </View>
      <Pressable onPress={onEdit} style={styles.updateBtn}>
        <Text style={styles.updateBtnText}>Editar</Text>
      </Pressable>
    </View>
  );
}

function HomeScreen({
  onMore,
  onSearch,
  goTab,
  profile,
  onEditProfile,
}: {
  onMore: (t: Track) => void;
  onSearch: () => void;
  goTab: (t: Tab) => void;
  profile: Profile;
  onEditProfile: () => void;
}) {
  const { currentTrack, playQueue, recent, playlists, tracksOf, downloaded, isPlaying, togglePlay, toggleShuffle, shuffle } =
    usePlayer();

  const forYou = useMemo(
    () => TRACKS.filter((t) => profile.artists.includes(t.artist)),
    [profile.artists],
  );

  const hero = currentTrack ?? recent[0] ?? forYou[0] ?? TRACKS[0];
  const [heroBase, heroGlow] = coverColors(hero.id);
  const heroPlaying = currentTrack?.id === hero.id && isPlaying;

  // Mezclas automáticas: grupos de 4 canciones.
  const mixes = useMemo(() => {
    const out: { id: string; name: string; tracks: Track[] }[] = [];
    for (let i = 0; i < TRACKS.length; i += 4) {
      out.push({
        id: `mix-${i / 4 + 1}`,
        name: `Mezcla ${i / 4 + 1}`,
        tracks: TRACKS.slice(i, i + 4),
      });
    }
    return out;
  }, []);

  // Accesos rápidos (2 columnas): descargadas, aleatorio y hasta 4 listas.
  const downloadedTracks = TRACKS.filter((t) => downloaded[t.id]);
  const shortcuts: { key: string; title: string; seed: string; onPress: () => void }[] = [
    {
      key: 'sc-downloads',
      title: 'Descargadas',
      seed: 'downloads',
      onPress: () => goTab('downloads'),
    },
    {
      key: 'sc-shuffle',
      title: 'Aleatorio',
      seed: 'shuffle-all',
      onPress: () => {
        if (!shuffle) toggleShuffle();
        playQueue(TRACKS, Math.floor(Math.random() * TRACKS.length));
      },
    },
    ...playlists.slice(0, 4).map((p: Playlist) => ({
      key: p.id,
      title: p.name,
      seed: p.id,
      onPress: () => {
        const list = tracksOf(p);
        if (list.length > 0) playQueue(list, 0);
        else goTab('playlists');
      },
    })),
  ];

  return (
    <FlatList
      data={TRACKS}
      keyExtractor={(t) => t.id}
      ListHeaderComponent={
        <View>
          {/* Saludo + botón de búsqueda */}
          <View style={styles.homeTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.hello} numberOfLines={1}>
                {greeting()}, {profile.name}
              </Text>
              <Text style={styles.helloSub}>¿Qué quieres escuchar hoy?</Text>
            </View>
            <Pressable onPress={onSearch} style={styles.searchBtn} hitSlop={8}>
              <Text style={styles.searchBtnIcon}>⌕</Text>
              <Text style={styles.searchBtnText}>Buscar</Text>
            </Pressable>
          </View>

          {/* Tarjeta grande "Continuar escuchando" */}
          <View style={[styles.hero, { backgroundColor: heroBase }]}>
            <View style={[styles.heroGlow, { backgroundColor: heroGlow }]} />
            <Text style={styles.heroLabel}>
              {currentTrack ? 'Reproduciendo ahora' : recent[0] ? 'Continuar escuchando' : 'Para empezar'}
            </Text>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {hero.title}
            </Text>
            <Text style={styles.heroArtist}>{hero.artist}</Text>
            <Pressable
              onPress={() => (currentTrack?.id === hero.id ? togglePlay() : playQueue(TRACKS, TRACKS.indexOf(hero)))}
              style={styles.heroPlay}
            >
              <Text style={styles.heroPlayText}>{heroPlaying ? '⏸  Pausar' : '▶  Reproducir'}</Text>
            </Pressable>
          </View>

          {/* Accesos rápidos */}
          <View style={styles.shortcutGrid}>
            {shortcuts.map((s) => (
              <Pressable key={s.key} onPress={s.onPress} style={styles.shortcut}>
                <View style={styles.shortcutInner}>
                  <Artwork seed={s.seed} size={48} radius={0} />
                  <Text style={styles.shortcutText} numberOfLines={2}>
                    {s.title}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>

          {/* Escuchadas recientemente */}
          {recent.length > 0 && (
            <View>
              <Text style={styles.section}>Escuchadas recientemente</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={recent}
                keyExtractor={(t) => `recent-${t.id}`}
                contentContainerStyle={{ paddingHorizontal: 12 }}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.card}
                    onPress={() => playQueue(recent, recent.indexOf(item))}
                  >
                    <Artwork seed={item.id} size={140} radius={12} />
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

          {/* Para ti: canciones de los artistas elegidos */}
          {forYou.length > 0 && (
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
                    <Artwork seed={item.id} size={140} radius={12} />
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

          {/* Mezclas para ti */}
          <Text style={styles.section}>Mezclas para ti</Text>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={mixes}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ paddingHorizontal: 12 }}
            renderItem={({ item }) => (
              <Pressable style={styles.card} onPress={() => playQueue(item.tracks, 0)}>
                <Artwork seed={item.id} size={140} radius={70} />
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {item.tracks.length} canciones
                </Text>
              </Pressable>
            )}
          />

          <Text style={styles.section}>
            Todas las canciones{downloadedTracks.length > 0 ? `  ·  ${downloadedTracks.length} sin conexión` : ''}
          </Text>
        </View>
      }
      ListFooterComponent={
        <View>
          <ProfileCard profile={profile} onEdit={onEditProfile} />
          <UpdateCard />
        </View>
      }
      renderItem={({ item, index }) => (
        <TrackRow
          track={item}
          active={item.id === currentTrack?.id}
          onPress={() => playQueue(TRACKS, index)}
          onMore={() => onMore(item)}
        />
      )}
    />
  );
}

/* ---------- Buscar ---------- */
function SearchScreen({ onMore }: { onMore: (t: Track) => void }) {
  const { currentTrack, playQueue } = usePlayer();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      q
        ? TRACKS.filter(
            (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
          )
        : [],
    [q],
  );
  const artists = useMemo(() => Array.from(new Set(TRACKS.map((t) => t.artist))), []);

  return (
    <View style={{ flex: 1 }}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="¿Qué quieres escuchar?"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        clearButtonMode="while-editing"
        autoCorrect={false}
      />
      {q ? (
        <FlatList
          data={results}
          keyExtractor={(t) => t.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>No se encontraron canciones.</Text>}
          renderItem={({ item, index }) => (
            <TrackRow
              track={item}
              active={item.id === currentTrack?.id}
              onPress={() => playQueue(results, index)}
              onMore={() => onMore(item)}
            />
          )}
        />
      ) : (
        <View>
          <Text style={styles.section}>Explorar por artista</Text>
          <View style={styles.tiles}>
            {artists.map((a) => {
              const [base, glow] = coverColors(a);
              return (
                <Pressable
                  key={a}
                  onPress={() => setQuery(a)}
                  style={[styles.tile, { backgroundColor: base }]}
                >
                  <View style={[styles.tileGlow, { backgroundColor: glow }]} />
                  <Text style={styles.tileText} numberOfLines={2}>
                    {a}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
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
          <Artwork seed={open.id} size={170} radius={16} />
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
          <Artwork seed={item.id} size={150} radius={12} />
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
  const { downloaded, downloading, download, currentTrack, playQueue } = usePlayer();
  const [busyAll, setBusyAll] = useState(false);

  const offline = TRACKS.filter((t) => downloaded[t.id]);
  const pending = TRACKS.filter((t) => !downloaded[t.id]);

  const downloadAll = async () => {
    setBusyAll(true);
    let failed = 0;
    for (const t of pending) {
      const ok = await download(t);
      if (!ok) failed++;
    }
    setBusyAll(false);
    if (failed > 0) {
      Alert.alert('Descarga incompleta', `${failed} canciones no se pudieron descargar. Revisa tu conexión.`);
    }
  };

  const busy = busyAll || Object.keys(downloading).length > 0;

  return (
    <FlatList
      data={offline}
      keyExtractor={(t) => t.id}
      ListHeaderComponent={
        <View>
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>Escucha sin conexión</Text>
            <Text style={styles.offlineSub}>
              {offline.length} de {TRACKS.length} canciones descargadas. Las descargadas suenan sin
              internet y sin gastar datos.
            </Text>
            {pending.length > 0 && (
              <Pressable
                onPress={downloadAll}
                disabled={busy}
                style={[styles.downloadAll, busy && { opacity: 0.6 }]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.bg} />
                ) : (
                  <Text style={styles.downloadAllText}>↓  Descargar todo ({pending.length})</Text>
                )}
              </Pressable>
            )}
          </View>
          {offline.length > 0 && <PlayButtons tracks={offline} />}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>
          Todavía no has descargado canciones. En “Inicio” pulsa ••• y elige “Descargar”.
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

/* ---------- Pantalla principal ---------- */
function Main({ profile, onEditProfile }: { profile: Profile; onEditProfile: () => void }) {
  const [tab, setTab] = useState<Tab>('home');
  const [full, setFull] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);

  const titles: Record<Tab, string | null> = {
    home: null,
    search: 'Buscar',
    playlists: 'Listas',
    downloads: 'Descargas',
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {titles[tab] && <Text style={styles.header}>{titles[tab]}</Text>}

      <View style={{ flex: 1 }}>
        {tab === 'home' && (
          <HomeScreen
            onMore={setMenuTrack}
            onSearch={() => setTab('search')}
            goTab={setTab}
            profile={profile}
            onEditProfile={onEditProfile}
          />
        )}
        {tab === 'search' && <SearchScreen onMore={setMenuTrack} />}
        {tab === 'playlists' && <PlaylistsScreen onMore={setMenuTrack} />}
        {tab === 'downloads' && <DownloadsScreen onMore={setMenuTrack} />}
      </View>

      <MiniPlayer onOpen={() => setFull(true)} />
      <TabBar tabs={TABS} active={tab} onChange={setTab} />

      <NowPlaying visible={full} onClose={() => setFull(false)} />
      <TrackMenu track={menuTrack} onClose={() => setMenuTrack(null)} />
    </View>
  );
}

export default function App() {
  // undefined = cargando, null = todavía no hay perfil (primera vez)
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    loadProfile().then(setProfile);
  }, []);

  if (profile === undefined) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (profile === null || editing) {
    return (
      <>
        <StatusBar style="light" />
        <Onboarding
          initial={profile}
          onCancel={profile ? () => setEditing(false) : undefined}
          onDone={(p) => {
            saveProfile(p);
            setProfile(p);
            setEditing(false);
          }}
        />
      </>
    );
  }

  return (
    <PlayerProvider>
      <Main profile={profile} onEditProfile={() => setEditing(true)} />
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
  section: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 10,
  },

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

  shortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginTop: 18,
  },
  shortcut: {
    width: '50%',
    padding: 4,
  },
  shortcutInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    overflow: 'hidden',
  },
  shortcutText: {
    flex: 1,
    paddingHorizontal: 10,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },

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
    marginBottom: 24,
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
  tiles: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  tile: {
    width: '46%',
    margin: '2%',
    height: 90,
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
  },
  tileGlow: {
    position: 'absolute',
    right: -20,
    bottom: -25,
    width: 80,
    height: 80,
    borderRadius: 40,
    opacity: 0.5,
  },
  tileText: { color: '#fff', fontSize: 16, fontWeight: '800' },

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
  createText: { color: colors.text, fontWeight: '700' },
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
  downloadAll: {
    backgroundColor: colors.green,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  downloadAllText: { color: colors.bg, fontSize: 15, fontWeight: '800' },
});
