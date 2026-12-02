export type Track = {
  id: string;
  title: string;
  artist: string;
  url: string;
};

// Canciones de ejemplo de SoundHelix (música generada, libre para pruebas).
// Reemplaza esta lista por tu propia API o tus propias URLs.
const BASE = 'https://www.soundhelix.com/examples/mp3';

export const TRACKS: Track[] = Array.from({ length: 10 }, (_, i) => ({
  id: `soundhelix-${i + 1}`,
  title: `SoundHelix Song ${i + 1}`,
  artist: 'T. Schürger',
  url: `${BASE}/SoundHelix-Song-${i + 1}.mp3`,
}));

export function findTrack(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}
