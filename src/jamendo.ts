import { JAMENDO_CLIENT_ID } from './config';
import { Artist, Track, registerTracks } from './tracks';

const BASE = 'https://api.jamendo.com/v3.0';
const TIMEOUT_MS = 15000;

type Raw = Record<string, unknown>;

function str(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

async function call(path: string, params: Record<string, string | number | boolean>): Promise<Raw[]> {
  const query = [
    `client_id=${encodeURIComponent(JAMENDO_CLIENT_ID)}`,
    'format=json',
    ...Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`),
  ].join('&');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetch(`${BASE}/${path}/?${query}`, { signal: controller.signal });
    } catch (e) {
      const aborted = e instanceof Error && e.name === 'AbortError';
      throw new Error(
        aborted
          ? 'Jamendo tardó demasiado en responder'
          : `Sin conexión con Jamendo (${e instanceof Error ? e.message : 'error de red'})`,
      );
    }
    if (!res.ok) throw new Error(`Jamendo respondió HTTP ${res.status}`);

    let json: { headers?: { status?: string; code?: number; error_message?: string }; results?: unknown };
    try {
      json = await res.json();
    } catch {
      throw new Error('Jamendo devolvió una respuesta que no se pudo leer');
    }
    if (json.headers?.status === 'failed') {
      throw new Error(`Jamendo rechazó la petición: ${json.headers.error_message || 'sin detalle'} (código ${json.headers.code ?? '?'})`);
    }
    return Array.isArray(json.results) ? (json.results as Raw[]) : [];
  } finally {
    clearTimeout(timer);
  }
}

function toTrack(r: Raw): Track | null {
  const id = str(r.id);
  const url = str(r.audio);
  if (!id || !url) return null;
  const downloadUrl = str(r.audiodownload);
  const allowed = r.audiodownload_allowed === true && downloadUrl !== '';
  return {
    id: `jm-${id}`,
    title: str(r.name) || 'Sin título',
    artist: str(r.artist_name) || 'Artista desconocido',
    artistId: str(r.artist_id) || undefined,
    url,
    downloadUrl: allowed ? downloadUrl : undefined,
    downloadAllowed: allowed,
    image: str(r.image) || undefined,
    license: str(r.license_ccurl) || undefined,
  };
}

function toArtist(r: Raw): Artist | null {
  const id = str(r.id);
  const name = str(r.name);
  if (!id || !name) return null;
  return { id, name, image: str(r.image) || undefined };
}

function mapTracks(rows: Raw[]): Track[] {
  const tracks = rows.map(toTrack).filter((t): t is Track => t !== null);
  registerTracks(tracks);
  return tracks;
}

function mapArtists(rows: Raw[]): Artist[] {
  return rows.map(toArtist).filter((a): a is Artist => a !== null);
}

/* ---------- Caché en memoria (evita repetir peticiones iguales) ---------- */
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

const MIN = 60 * 1000;
const TRACK_OPTS = { imagesize: 300, audioformat: 'mp32' } as const;

/* ---------- API pública ---------- */
export function popularTracks(limit = 30): Promise<Track[]> {
  return cached(`popular-tracks:${limit}`, 10 * MIN, async () =>
    mapTracks(await call('tracks', { order: 'popularity_week', limit, ...TRACK_OPTS })),
  );
}

export function popularArtists(limit = 20): Promise<Artist[]> {
  return cached(`popular-artists:${limit}`, 10 * MIN, async () =>
    mapArtists(await call('artists', { order: 'popularity_week', hasimage: true, limit })),
  );
}

export async function searchArtists(query: string, limit = 15): Promise<Artist[]> {
  return mapArtists(
    await call('artists', { namesearch: query, order: 'popularity_total', limit }),
  );
}

export async function searchTracks(query: string, limit = 25): Promise<Track[]> {
  return mapTracks(await call('tracks', { search: query, limit, ...TRACK_OPTS }));
}

// Foto de un artista a partir de su identificador.
const artistImage = (id: string) =>
  `https://usercontent.jamendo.com?type=artist&id=${id}&width=300`;

/** Artistas más escuchados de un género (una canción por artista, sin repetir). */
export function artistsByGenre(tag: string, limit = 24): Promise<Artist[]> {
  return cached(`genre-artists:${tag}:${limit}`, 10 * MIN, async () => {
    const rows = await call('tracks', {
      tags: tag,
      groupby: 'artist_id',
      order: 'popularity_total',
      limit,
      imagesize: 100,
    });
    const seen = new Set<string>();
    const out: Artist[] = [];
    for (const r of rows) {
      const id = str(r.artist_id);
      const name = str(r.artist_name);
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name, image: artistImage(id) });
    }
    return out;
  });
}

/** Canciones más escuchadas de un género esta semana. */
export function tracksByGenre(tag: string, limit = 30): Promise<Track[]> {
  return cached(`genre-tracks:${tag}:${limit}`, 10 * MIN, async () =>
    mapTracks(await call('tracks', { tags: tag, order: 'popularity_week', limit, ...TRACK_OPTS })),
  );
}

export function artistTracks(artistId: string, limit = 40): Promise<Track[]> {
  return cached(`artist-tracks:${artistId}:${limit}`, 10 * MIN, async () =>
    mapTracks(
      await call('tracks', { artist_id: artistId, order: 'popularity_total', limit, ...TRACK_OPTS }),
    ),
  );
}
