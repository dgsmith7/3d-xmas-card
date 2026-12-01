import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  loader: { '.jpg': 'dataurl' },
  legalComments: 'inline',
});
const template = await readFile('src/template.html', 'utf8');
const logo = await readFile('assets/DGSClogo.svg');
const notices = await readFile('THIRD_PARTY_NOTICES.txt', 'utf8');
const script = `/*\n${notices}\n*/\n${result.outputFiles[0].text}`.replace(/<\/script/gi, '<\\/script');
const html = template
  .replaceAll('src="../assets/DGSClogo.svg"', () => `src="data:image/svg+xml;base64,${logo.toString('base64')}"`)
  .replace('/* CARD_SCRIPT */', () => script);
new Script(html.match(/<script>([\s\S]*)<\/script>/)[1]);
await writeFile('index.html', html);
console.log('Built index.html: standalone, with Three.js and Earth imagery embedded.');
