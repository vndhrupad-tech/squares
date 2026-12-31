// Writes every Android icon from src/logo.js. Run: node tools/icons.mjs
import { writeFile } from 'node:fs/promises';
import { LOGO, REACH, logoPath } from '../src/logo.js';
const RES = new URL('../android/app/src/main/res/drawable/', import.meta.url);
const vector = (size, k, mono) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${size}dp" android:height="${size}dp"
    android:viewportWidth="${size}" android:viewportHeight="${size}">
${LOGO.map(s => `    <path android:fillColor="${mono ? '#FFFFFFFF' : '#FF' + s.c.slice(1).toUpperCase()}" android:pathData="${logoPath(s, k, size / 2 - 50 * k, size / 2 - 50 * k)}"/>`).join('\n')}
</vector>
`;
// Launchers may crop to a circle of 36 around the middle, and Android asks to keep the art within 33.
const icon = 32.5 / REACH;
await writeFile(new URL('ic_launcher_foreground.xml', RES), vector(108, icon));
await writeFile(new URL('ic_launcher_monochrome.xml', RES), vector(108, icon, true));
// The splash shows a circle of 96 around the middle.
await writeFile(new URL('splash_icon.xml', RES), vector(288, 78 / REACH));
await writeFile(new URL('ic_stat_square.xml', RES), vector(24, 0.27, true));
console.log('icons written, logo reach', REACH.toFixed(1));
