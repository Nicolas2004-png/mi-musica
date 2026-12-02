import { Platform, StatusBar } from 'react-native';

// Paleta: fondo oscuro tipo Spotify, acento rosa-rojo tipo Apple Music,
// y verde para el indicador de "descargada".
export const colors = {
  bg: '#0A0A0E',
  surface: '#17171E',
  surfaceAlt: '#23232D',
  text: '#FFFFFF',
  textMuted: '#9B9BAF',
  accent: '#FA2D48',
  green: '#1ED760',
  danger: '#FF5A5F',
};

// Colores para las portadas generadas (base + brillo).
export const coverPalette: [string, string][] = [
  ['#FA2D48', '#FF8A5C'],
  ['#7C3AED', '#C084FC'],
  ['#0EA5E9', '#67E8F9'],
  ['#10B981', '#A7F3D0'],
  ['#F59E0B', '#FDE68A'],
  ['#EC4899', '#F9A8D4'],
  ['#6366F1', '#A5B4FC'],
  ['#14B8A6', '#5EEAD4'],
];

export function coverColors(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return coverPalette[hash % coverPalette.length];
}

// Márgenes seguros simples (sin dependencias extra).
export const insets = {
  top: Platform.select({ ios: 54, default: (StatusBar.currentHeight ?? 24) + 8 }) as number,
  bottom: Platform.select({ ios: 28, default: 16 }) as number,
};

export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
