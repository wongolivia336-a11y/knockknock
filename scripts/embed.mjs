import { copyFile } from 'node:fs/promises';
import { build } from 'vite';

// Embed the current experience without the historic assets and classic entry.
const outDir = 'dist/knock-demo';
await build({ mode: 'embedded', build: { outDir, copyPublicDir: false } });
await copyFile('public/knock.svg', outDir + '/knock.svg');
