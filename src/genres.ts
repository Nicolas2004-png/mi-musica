export type Genre = {
  /** Etiqueta que entiende Jamendo (en inglés, minúsculas). */
  key: string;
  /** Nombre que ve el usuario. */
  label: string;
};

export const GENRES: Genre[] = [
  { key: 'pop', label: 'Pop' },
  { key: 'rock', label: 'Rock' },
  { key: 'hiphop', label: 'Hip hop' },
  { key: 'electronic', label: 'Electrónica' },
  { key: 'dance', label: 'Dance' },
  { key: 'latin', label: 'Latina' },
  { key: 'reggae', label: 'Reggae' },
  { key: 'rnb', label: 'R&B' },
  { key: 'jazz', label: 'Jazz' },
  { key: 'blues', label: 'Blues' },
  { key: 'classical', label: 'Clásica' },
  { key: 'metal', label: 'Metal' },
  { key: 'punk', label: 'Punk' },
  { key: 'folk', label: 'Folk' },
  { key: 'country', label: 'Country' },
  { key: 'funk', label: 'Funk' },
  { key: 'ambient', label: 'Ambient' },
  { key: 'lounge', label: 'Lounge' },
  { key: 'soundtrack', label: 'Bandas sonoras' },
  { key: 'world', label: 'Música del mundo' },
];
