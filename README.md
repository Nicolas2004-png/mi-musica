# Mi Música – Reproductor de música gratuito y de código abierto

App móvil para Android e iOS hecha con React Native + Expo.
Licencia **MIT**: puedes usarla, modificarla y distribuirla libremente.

## Funciones
- **Diseño** inspirado en lo mejor de dos mundos: títulos grandes, portadas redondeadas y mini reproductor flotante (estilo Apple Music) con barra de pestañas inferior, cuadrícula de listas y el indicador verde de “descargada” (estilo Spotify)
- Reproducción: play/pausa, siguiente, anterior, barra de progreso (toca para saltar)
- Modo aleatorio y repetir (apagado → toda la lista → una canción)
- Búsqueda en la biblioteca
- Listas de reproducción (se guardan en el dispositivo)
- **Modo sin conexión**: descarga canciones una por una (menú •••) o todas desde la pestaña “Descargas”. Las descargadas suenan sin internet
- Reproducción en segundo plano y controles en la pantalla de bloqueo

## Cómo ejecutarla
1. Instala Node.js (v20 o superior).
2. En esta carpeta:
   ```bash
   npm install
   npx expo install --fix     # ajusta las versiones al SDK de Expo
   npx expo start
   ```
3. Escanea el QR con la app **Expo Go** en tu celular.

> El audio en segundo plano y los controles de la pantalla de bloqueo
> funcionan de forma fiable en una *development build*, no siempre en Expo Go:
> ```bash
> npx expo run:android      # o: npx expo run:ios (requiere Mac)
> ```

## Tu música (y los derechos de autor)
Edita `src/tracks.ts`. Cada canción es `{ id, title, artist, url }`, donde
`url` apunta a un archivo de audio accesible por internet (mp3, m4a, etc.).
Ahora mismo usa canciones de ejemplo de SoundHelix.

Como la app permite **descargar**, usa solo música que tengas derecho a
distribuir y descargar: la tuya, o con licencias libres (por ejemplo Creative Commons
en Free Music Archive, Jamendo o el Internet Archive). Revisa siempre la licencia de cada canción.

## Estructura
- `App.tsx` – pantallas (Biblioteca, Listas, Descargas)
- `src/PlayerContext.tsx` – lógica del reproductor (cola, shuffle, repeat, playlists, descargas)
- `src/downloads.ts` – descarga y borrado de archivos en el dispositivo
- `src/ui.tsx` – componentes (portadas, mini reproductor, reproductor completo, menús, pestañas)
- `src/theme.ts` – colores y estilos compartidos
- `src/tracks.ts` – catálogo de canciones
- `src/storage.ts` – guardado de listas con AsyncStorage
- `app.json` – configuración (incluye el plugin de audio en segundo plano)

## Actualizaciones automáticas desde GitHub
El código vive en GitHub. Cada vez que se sube un cambio a la rama `main`, un flujo
automático (`.github/workflows/publicar-actualizacion.yml`) lo publica con **EAS Update**
y la app instalada en el celular lo descarga sola al abrirse (también puedes pulsar
**Buscar** en la tarjeta “Actualizaciones” al final de la pantalla Inicio).

Configuración, una sola vez:
1. Crea una cuenta gratuita en expo.dev y un token en *Account settings → Access tokens*.
2. En tu repositorio de GitHub: *Settings → Secrets and variables → Actions → New repository secret*,
   nombre `EXPO_TOKEN`, valor: el token.
3. En la carpeta del proyecto ejecuta:
   ```bash
   npx eas-cli login
   npx eas-cli init
   npx eas-cli update:configure
   ```
   y sube los cambios que se generen (`app.json`) a GitHub.
4. Genera la app instalable una sola vez (Android, archivo .apk):
   ```bash
   npx eas-cli build --platform android --profile preview
   ```
   Instala el .apk en el celular con el enlace que te da al terminar.

A partir de ahí, cada cambio subido a `main` llega al celular sin reinstalar nada.
Las actualizaciones solo cambian el código y los textos de la app. Si se agrega una librería
nativa nueva, hay que generar una app nueva (paso 4) y subir el número de `version` en `app.json`.

## Antes de publicar
- Cambia `com.tuempresa.musicplayer` en `app.json` por tu identificador.
- Cambia el nombre en `LICENSE` por el tuyo o el de tu organización.
- Súbelo a GitHub/GitLab para que otros puedan contribuir.
