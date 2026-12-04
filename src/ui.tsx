import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors, coverColors, formatTime, insets } from './theme';
import { usePlayer } from './PlayerContext';
import { Track } from './tracks';

/* ---------- Portada: imagen real si existe; si no, una portada de colores ---------- */
export function Artwork({
  seed,
  size,
  radius = 8,
  uri,
}: {
  seed: string;
  size: number;
  radius?: number;
  uri?: string;
}) {
  const [base, glow] = coverColors(seed);
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: base }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: base,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: -size * 0.3,
          right: -size * 0.3,
          width: size * 0.9,
          height: size * 0.9,
          borderRadius: size,
          backgroundColor: glow,
          opacity: 0.55,
        }}
      />
      <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: size * 0.42 }}>♪</Text>
    </View>
  );
}

/* ---------- Indicador de "descargada" (círculo verde, estilo Spotify) ---------- */
export function DownloadedBadge() {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>↓</Text>
    </View>
  );
}

/* ---------- Barra de progreso (toca para saltar a un punto) ---------- */
export function SeekBar() {
  const { position, duration, seekTo } = usePlayer();
  const [width, setWidth] = useState(1);
  const ratio = duration > 0 ? Math.min(1, position / duration) : 0;

  return (
    <View>
      <Pressable
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width || 1)}
        onPress={(e) => duration > 0 && seekTo((e.nativeEvent.locationX / width) * duration)}
        style={styles.seekHit}
      >
        <View style={styles.seekTrack}>
          <View style={[styles.seekFill, { width: `${ratio * 100}%` }]} />
        </View>
        <View style={[styles.seekThumb, { left: `${ratio * 100}%` }]} />
      </Pressable>
      <View style={styles.timeRow}>
        <Text style={styles.time}>{formatTime(position)}</Text>
        <Text style={styles.time}>{formatTime(duration)}</Text>
      </View>
    </View>
  );
}

/* ---------- Fila de canción ---------- */
export function TrackRow({
  track,
  active,
  onPress,
  onMore,
}: {
  track: Track;
  active?: boolean;
  onPress: () => void;
  onMore?: () => void;
}) {
  const { downloaded, downloading } = usePlayer();
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <Artwork seed={track.id} size={52} radius={8} uri={track.image} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[styles.rowTitle, active && { color: colors.accent }]} numberOfLines={1}>
          {track.title}
        </Text>
        <View style={styles.subRow}>
          {downloaded[track.id] && <DownloadedBadge />}
          {downloading[track.id] && (
            <ActivityIndicator size="small" color={colors.green} style={{ marginRight: 6 }} />
          )}
          <Text style={styles.rowSub} numberOfLines={1}>
            {track.artist}
          </Text>
        </View>
      </View>
      {onMore && (
        <Pressable onPress={onMore} hitSlop={12} style={styles.iconBtn}>
          <Text style={styles.moreText}>•••</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

/* ---------- Iconos minimalistas dibujados con formas (sin emojis de colores) ---------- */
export function Icon({
  name,
  size = 24,
  color = '#fff',
}: {
  name: 'play' | 'pause' | 'next' | 'prev' | 'shuffle' | 'repeat' | 'repeat-one';
  size?: number;
  color?: string;
}) {
  const tri = (dir: 'right' | 'left', h: number) => ({
    width: 0,
    height: 0,
    borderTopWidth: h / 2,
    borderBottomWidth: h / 2,
    borderTopColor: 'transparent' as const,
    borderBottomColor: 'transparent' as const,
    ...(dir === 'right'
      ? { borderLeftWidth: h * 0.85, borderLeftColor: color }
      : { borderRightWidth: h * 0.85, borderRightColor: color }),
  });
  const box = { width: size, height: size, alignItems: 'center' as const, justifyContent: 'center' as const };

  if (name === 'play')
    return (
      <View style={[box, { paddingLeft: size * 0.12 }]}>
        <View style={tri('right', size * 0.85)} />
      </View>
    );
  if (name === 'pause')
    return (
      <View style={[box, { flexDirection: 'row', gap: size * 0.16 }]}>
        <View style={{ width: size * 0.22, height: size * 0.8, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: size * 0.22, height: size * 0.8, borderRadius: 2, backgroundColor: color }} />
      </View>
    );
  if (name === 'next')
    return (
      <View style={[box, { flexDirection: 'row' }]}>
        <View style={tri('right', size * 0.7)} />
        <View style={{ width: size * 0.12, height: size * 0.7, backgroundColor: color, borderRadius: 1 }} />
      </View>
    );
  if (name === 'prev')
    return (
      <View style={[box, { flexDirection: 'row' }]}>
        <View style={{ width: size * 0.12, height: size * 0.7, backgroundColor: color, borderRadius: 1 }} />
        <View style={tri('left', size * 0.7)} />
      </View>
    );
  if (name === 'shuffle')
    return (
      <View style={box}>
        <Text style={{ color, fontSize: size * 0.95, lineHeight: size * 1.1, includeFontPadding: false }}>
          ⇄
        </Text>
      </View>
    );
  return (
    <View style={box}>
      <Text style={{ color, fontSize: size * 0.95, lineHeight: size * 1.1, includeFontPadding: false }}>
        ↻
      </Text>
      {name === 'repeat-one' && (
        <Text
          style={{
            position: 'absolute',
            color,
            fontSize: size * 0.38,
            fontWeight: '900',
            includeFontPadding: false,
          }}
        >
          1
        </Text>
      )}
    </View>
  );
}

/* ---------- Fondo con la portada difuminada (si no hay imagen, un degradado de colores) ---------- */
export function CoverBackdrop({
  track,
  blur = 50,
  dim = 0.45,
}: {
  track: Track | null;
  blur?: number;
  dim?: number;
}) {
  const uri = track?.image;
  const [base, glow] = coverColors(track?.id ?? 'none');
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = !!uri && failedUri !== uri;

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: base }]} />
      <View
        style={{
          position: 'absolute',
          top: '-15%',
          right: '-25%',
          width: '90%',
          aspectRatio: 1,
          borderRadius: 999,
          backgroundColor: glow,
          opacity: 0.5,
        }}
      />
      {showImage && (
        <Image
          source={{ uri }}
          blurRadius={blur}
          resizeMode="cover"
          onError={() => uri && setFailedUri(uri)}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
    </View>
  );
}

/* ---------- Mini reproductor flotante (con la portada difuminada de fondo) ---------- */
export function MiniPlayer({ onOpen }: { onOpen: () => void }) {
  const { currentTrack, isPlaying, isBuffering, togglePlay, next, position, duration } =
    usePlayer();
  if (!currentTrack) return null;
  const ratio = duration > 0 ? Math.min(1, position / duration) : 0;
  return (
    <Pressable onPress={onOpen} style={styles.mini}>
      <CoverBackdrop track={currentTrack} blur={25} dim={0.5} />
      <Artwork seed={currentTrack.id} size={44} radius={8} uri={currentTrack.image} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.miniTitle} numberOfLines={1}>
          {currentTrack.title}
        </Text>
        <Text style={styles.miniSub} numberOfLines={1}>
          {currentTrack.artist}
        </Text>
      </View>
      {isBuffering && <ActivityIndicator color="#fff" style={{ marginRight: 8 }} />}
      <Pressable onPress={togglePlay} hitSlop={10} style={styles.miniBtn}>
        <Icon name={isPlaying ? 'pause' : 'play'} size={22} />
      </Pressable>
      <Pressable onPress={next} hitSlop={10} style={styles.miniBtn}>
        <Icon name="next" size={22} />
      </Pressable>
      <View style={styles.miniProgress}>
        <View style={[styles.miniProgressFill, { width: `${ratio * 100}%` }]} />
      </View>
    </Pressable>
  );
}

/* ---------- Menú de canción (descargar / agregar a lista) ---------- */
export function TrackMenu({ track, onClose }: { track: Track | null; onClose: () => void }) {
  const { playlists, addToPlaylist, downloaded, downloading, download, removeDownloaded } =
    usePlayer();
  const [choosing, setChoosing] = useState(false);

  const close = () => {
    setChoosing(false);
    onClose();
  };

  const onDownload = async () => {
    if (!track) return;
    const t = track;
    close();
    const ok = await download(t);
    if (!ok) {
      Alert.alert('No se pudo descargar', 'Revisa tu conexión a internet e inténtalo de nuevo.');
    }
  };

  const isDown = !!track && !!downloaded[track.id];
  const isBusy = !!track && !!downloading[track.id];

  return (
    <Modal visible={!!track} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          {track && (
            <View style={styles.sheetHeader}>
              <Artwork seed={track.id} size={56} radius={10} uri={track.image} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.rowSub}>{track.artist}</Text>
              </View>
            </View>
          )}

          {!choosing ? (
            <>
              <Pressable style={styles.sheetItem} onPress={() => setChoosing(true)}>
                <Text style={styles.sheetIcon}>＋</Text>
                <Text style={styles.sheetLabel}>Agregar a una lista</Text>
              </Pressable>
              {isDown ? (
                <Pressable
                  style={styles.sheetItem}
                  onPress={() => {
                    if (track) removeDownloaded(track);
                    close();
                  }}
                >
                  <Text style={[styles.sheetIcon, { color: colors.danger }]}>✕</Text>
                  <Text style={[styles.sheetLabel, { color: colors.danger }]}>
                    Quitar descarga
                  </Text>
                </Pressable>
              ) : track?.license === 'local' ? (
                <View style={[styles.sheetItem, { opacity: 0.6 }]}>
                  <Text style={styles.sheetIcon}>✓</Text>
                  <Text style={styles.sheetLabel}>Ya está en tu teléfono (sin conexión)</Text>
                </View>
              ) : track?.downloadAllowed === false ? (
                <View style={[styles.sheetItem, { opacity: 0.5 }]}>
                  <Text style={styles.sheetIcon}>⊘</Text>
                  <Text style={styles.sheetLabel}>El autor no permite descargar esta canción</Text>
                </View>
              ) : (
                <Pressable style={styles.sheetItem} onPress={onDownload} disabled={isBusy}>
                  <Text style={[styles.sheetIcon, { color: colors.green }]}>↓</Text>
                  <Text style={styles.sheetLabel}>
                    {isBusy ? 'Descargando…' : 'Descargar para escuchar sin conexión'}
                  </Text>
                </Pressable>
              )}
            </>
          ) : playlists.length === 0 ? (
            <Text style={[styles.rowSub, { marginTop: 16 }]}>
              Aún no tienes listas. Crea una en la pestaña “Listas”.
            </Text>
          ) : (
            playlists.map((p) => (
              <Pressable
                key={p.id}
                style={styles.sheetItem}
                onPress={() => {
                  if (track) addToPlaylist(p.id, track);
                  close();
                }}
              >
                <Artwork seed={p.id} size={36} radius={6} />
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.sheetLabel}>{p.name}</Text>
                  <Text style={styles.rowSub}>{p.trackIds.length} canciones</Text>
                </View>
              </Pressable>
            ))
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ---------- Reproductor completo (portada difuminada de fondo, estilo Apple Music) ---------- */
export function NowPlaying({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  // El menú se dibuja dentro de este modal para evitar problemas de modales apilados en iOS.
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [showQueue, setShowQueue] = useState(false);
  const { width, height } = useWindowDimensions();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    shuffle,
    repeat,
    togglePlay,
    next,
    previous,
    toggleShuffle,
    cycleRepeat,
    queue,
    playQueue,
    downloaded,
  } = usePlayer();

  // La portada se adapta a pantallas pequeñas.
  const cover = Math.max(160, Math.min(width - 56, 340, height * 0.4));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.full}>
        <CoverBackdrop track={currentTrack} blur={60} dim={0.55} />

        <View style={styles.grabber} />
        <View style={styles.fullTop}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>⌄</Text>
          </Pressable>
          <Text style={styles.fullTopLabel}>{showQueue ? 'A continuación' : 'Reproduciendo'}</Text>
          <Pressable
            onPress={() => currentTrack && setMenuTrack(currentTrack)}
            hitSlop={12}
            disabled={!currentTrack}
          >
            <Text style={styles.moreLight}>•••</Text>
          </Pressable>
        </View>

        {showQueue ? (
          <FlatList
            data={queue}
            keyExtractor={(t) => t.id}
            style={{ flex: 1, marginTop: 12 }}
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                active={item.id === currentTrack?.id}
                onPress={() => playQueue(queue, index)}
              />
            )}
          />
        ) : (
          <View style={styles.coverArea}>
            <View style={styles.coverWrap}>
              <Artwork
                seed={currentTrack?.id ?? 'none'}
                size={cover}
                radius={20}
                uri={currentTrack?.image}
              />
            </View>
          </View>
        )}

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fullTitle} numberOfLines={1}>
              {currentTrack?.title ?? 'Nada reproduciéndose'}
            </Text>
            <Text style={styles.fullArtist} numberOfLines={1}>
              {currentTrack?.artist ?? ''}
            </Text>
          </View>
          {currentTrack && downloaded[currentTrack.id] && <DownloadedBadge />}
        </View>

        <SeekBar />

        <View style={styles.controls}>
          <Pressable onPress={toggleShuffle} hitSlop={10}>
            <Icon name="shuffle" size={24} color={shuffle ? colors.green : 'rgba(255,255,255,0.8)'} />
          </Pressable>
          <Pressable onPress={previous} hitSlop={10}>
            <Icon name="prev" size={34} />
          </Pressable>
          <Pressable onPress={togglePlay} style={styles.playBtn}>
            {isBuffering ? (
              <ActivityIndicator color={colors.bg} />
            ) : (
              <Icon name={isPlaying ? 'pause' : 'play'} size={30} color={colors.bg} />
            )}
          </Pressable>
          <Pressable onPress={next} hitSlop={10}>
            <Icon name="next" size={34} />
          </Pressable>
          <Pressable onPress={cycleRepeat} hitSlop={10}>
            <Icon
              name={repeat === 'one' ? 'repeat-one' : 'repeat'}
              size={24}
              color={repeat !== 'off' ? colors.green : 'rgba(255,255,255,0.8)'}
            />
          </Pressable>
        </View>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => setShowQueue((s) => !s)}
            style={[styles.bottomBtn, showQueue && { backgroundColor: 'rgba(255,255,255,0.3)' }]}
          >
            <Text style={styles.bottomBtnText}>☰  {showQueue ? 'Ver portada' : 'Cola'}</Text>
          </Pressable>
        </View>

        <TrackMenu track={menuTrack} onClose={() => setMenuTrack(null)} />
      </View>
    </Modal>
  );
}

/* ---------- Barra de pestañas inferior ---------- */
export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  onCreate,
}: {
  tabs: { key: T; label: string; icon: string }[];
  active: T;
  onChange: (key: T) => void;
  onCreate?: () => void;
}) {
  return (
    <View style={styles.tabBar}>
      {tabs.map((t) => (
        <Pressable key={t.key} onPress={() => onChange(t.key)} style={styles.tabItem}>
          <Text style={[styles.tabIcon, active === t.key && { color: colors.text }]}>
            {t.icon}
          </Text>
          <Text style={[styles.tabLabel, active === t.key && { color: colors.text }]}>
            {t.label}
          </Text>
        </Pressable>
      ))}
      {onCreate && (
        <Pressable onPress={onCreate} style={styles.tabItem}>
          <Text style={styles.tabIcon}>＋</Text>
          <Text style={styles.tabLabel}>Crear</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  badgeText: { color: colors.bg, fontSize: 11, fontWeight: '900', lineHeight: 13 },

  seekHit: { paddingVertical: 12, justifyContent: 'center' },
  seekTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  seekFill: { height: 4, backgroundColor: colors.text },
  seekThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.text,
    marginLeft: -6,
    top: 8,
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowSub: { color: colors.textMuted, fontSize: 13 },
  subRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  moreText: { color: colors.textMuted, fontSize: 14, letterSpacing: 1 },

  mini: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    marginHorizontal: 8,
    marginBottom: 6,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  miniTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  miniSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  miniBtn: { paddingHorizontal: 10 },
  miniIcon: { color: colors.text, fontSize: 22 },
  miniProgress: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  miniProgressFill: { height: 2, backgroundColor: colors.accent },

  full: {
    flex: 1,
    backgroundColor: '#000',
    paddingTop: insets.top - 14,
    paddingBottom: insets.bottom,
    paddingHorizontal: 24,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginBottom: 8,
  },
  fullTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fullTopLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  close: { color: '#fff', fontSize: 30 },
  moreLight: { color: '#fff', fontSize: 16, letterSpacing: 1 },
  coverArea: { flex: 1, justifyContent: 'center' },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 8 },
  bottomBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  bottomBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  coverWrap: {
    alignSelf: 'center',
    marginVertical: 12,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  fullTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  fullArtist: { color: 'rgba(255,255,255,0.75)', fontSize: 16, marginTop: 2 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 14,
  },
  ctrl: { color: '#fff', fontSize: 32 },
  ctrlSmall: { color: 'rgba(255,255,255,0.75)', fontSize: 22 },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { color: colors.bg, fontSize: 28 },
  queueTitle: { color: colors.textMuted, fontSize: 13, fontWeight: '700', marginTop: 4, marginBottom: 4 },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    padding: 20,
    paddingBottom: insets.bottom + 8,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surfaceAlt,
  },
  sheetItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  sheetIcon: { color: colors.text, fontSize: 20, width: 32 },
  sheetLabel: { color: colors.text, fontSize: 16, fontWeight: '500' },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(23,23,30,0.98)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.surfaceAlt,
    paddingTop: 8,
    paddingBottom: insets.bottom - 4,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabIcon: { color: colors.textMuted, fontSize: 22 },
  tabLabel: { color: colors.textMuted, fontSize: 11, marginTop: 2, fontWeight: '600' },
});
