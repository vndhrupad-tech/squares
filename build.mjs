// npm run build        writes the app into www/ for Android
// node build.mjs demo  writes dist-preview/index.html, one page for the browser with sample data
import * as esbuild from 'esbuild';
import { mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
const demo = process.argv[2] === 'demo', out = demo ? 'dist-preview' : 'www', FONT = 'node_modules/@fontsource-variable/dm-sans/';
const text = async p => (await readFile(p, 'utf8')).replace(/\r/g, '').trim();
const licences = [await text('node_modules/@fontsource-variable/dm-sans/LICENSE'), await text('node_modules/preact/LICENSE'), await text('node_modules/@capacitor/core/LICENSE')].join('\n\n----------\n\n');
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const { outputFiles: [js] } = await esbuild.build({
  entryPoints: ['src/app.jsx'], bundle: true, write: false, format: 'iife', target: 'chrome100', minify: !demo, charset: 'utf8',
  jsx: 'automatic', jsxImportSource: 'preact', define: { __DEMO__: String(demo), __VERSION__: JSON.stringify(JSON.parse(await readFile('package.json', 'utf8')).version), __UPDATES__: JSON.stringify(process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}/releases/latest` : ''), __LICENCES__: JSON.stringify(licences) }
});
let css = await readFile('src/styles.css', 'utf8'), html = await readFile('src/index.html', 'utf8');
// The variable font with weight and optical size, in the pieces the package ships: Latin, extended Latin and extra symbols
const faces = [...(await readFile(FONT + 'standard.css', 'utf8')).matchAll(/files\/(dm-sans-([\w-]+)-standard-normal\.woff2)[^}]*?unicode-range: ([^;]+);/g)].map(([, file, name, range]) => ({ file, name, range }));
if (faces.length !== 3) throw Error('DM Sans: expected 3 font files, found ' + faces.length);
const face = (url, range) => `@font-face{font-family:"DM Sans Variable";font-weight:100 1000;font-display:block;src:url(${url}) format("woff2");unicode-range:${range}}\n`;
if (demo) {
  // The preview is one file, so it carries only the Latin piece.
  const main = faces.find(f => f.name === 'latin');
  css = face('data:font/woff2;base64,' + (await readFile(`${FONT}files/${main.file}`)).toString('base64'), main.range) + css + await readFile('src/frame.css', 'utf8');
  html = html.replace('<!--META-->', `<meta name="claude:search" content="Squares is a habit tracker app for Android phones, shown here as a working preview in a phone frame. Each habit is a tinted card with a grid of small rounded squares in the style of a contribution graph, and one big square to tap for today. Has Habits, Stats and Settings screens, a pop-up for each habit with its whole year, streaks, rest days, count goals, reminders and shareable posters. Black screens with orange, blue, indigo, red, green and yellow cards. Also known as a streak tracker, habit heatmap or habit grid.">`)
    .replace('<!--CSS-->', () => `<style>${css}</style>`).replace('<!--FRAME-->', '<div id="phone"><i class="cam"></i><span class="clock"></span><i class="pillbar"></i>').replace('<!--/FRAME-->', '</div>')
    .replace('<!--JS-->', () => `<script>{const c=document.querySelector('.clock'),t=()=>c.textContent=new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});t();setInterval(t,10000);const f=()=>document.documentElement.style.setProperty('--fit',Math.min(1,(innerHeight-36)/880));f();addEventListener('resize',f)}</script><script>${js.text.replace(/<\/script/g, '<\\/script')}</script>`);
} else {
  for (const f of faces) await copyFile(`${FONT}files/${f.file}`, `${out}/${f.name}.woff2`);
  await writeFile(out + '/app.css', faces.map(f => face(f.name + '.woff2', f.range)).join('') + css);
  await writeFile(out + '/app.js', js.contents);
  html = html.replace('<!--META-->', '').replace('<!--CSS-->', '<link rel="stylesheet" href="app.css">').replace('<!--JS-->', '<script src="app.js"></script>').replace(/<!--\/?FRAME-->/g, '');
}
await writeFile(out + '/index.html', html);
console.log(out, (js.contents.length / 1024).toFixed(0) + ' KB of script');
