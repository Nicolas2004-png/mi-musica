import { Directory, File, Paths } from 'expo-file-system';
import { Track } from './tracks';

// Las canciones descargadas viven en la carpeta de documentos de la app.
// Guardamos solo el nombre del archivo (no la ruta absoluta), porque la ruta
// del contenedor puede cambiar entre actualizaciones en iOS.
const DIR_NAME = 'downloads';

function extensionOf(url: string): string {
  // Solo se mira la ruta (sin el dominio ni los parámetros).
  const path = url.split('?')[0].split('#')[0].replace(/^https?:\/\/[^/]+/, '');
  const match = path.match(/\.([a-zA-Z0-9]{2,5})$/);
  return match ? match[1].toLowerCase() : 'mp3';
}

function downloadsDir(): Directory {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (!dir.exists) dir.create({ idempotent: true });
  return dir;
}

export function fileFor(track: Track): File {
  return new File(downloadsDir(), `${track.id}.${extensionOf(track.url)}`);
}

/** ¿Existe el archivo descargado de esta canción? */
export function isDownloaded(track: Track): boolean {
  try {
    return fileFor(track).exists;
  } catch {
    return false;
  }
}

/** URI local de la canción si está descargada; si no, null. */
export function localUri(track: Track): string | null {
  try {
    const file = fileFor(track);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** Descarga la canción al dispositivo. Lanza un error si falla. */
export async function downloadTrack(track: Track): Promise<void> {
  // Respetar la licencia: si el autor no permite descargar, no se descarga.
  if (track.downloadAllowed === false) {
    throw new Error('El autor no permite descargar esta canción.');
  }
  const file = fileFor(track);
  try {
    await File.downloadFileAsync(track.downloadUrl ?? track.url, file, { idempotent: true });
  } catch (error) {
    // No dejar archivos a medias si la descarga falló.
    try {
      if (file.exists) file.delete();
    } catch {
      // ignorar
    }
    throw error;
  }
}

export function removeDownload(track: Track): void {
  try {
    const file = fileFor(track);
    if (file.exists) file.delete();
  } catch {
    // ignorar
  }
}
