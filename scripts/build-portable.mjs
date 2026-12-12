import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distAssetsDir = path.resolve(rootDir, 'dist', 'assets');

if (!fs.existsSync(distAssetsDir)) {
  console.error('dist/assets not found. Run "npm run build" first.');
  process.exit(1);
}

const cssFile = fs
  .readdirSync(distAssetsDir)
  .find((file) => file.endsWith('.css'));

if (!cssFile) {
  console.error('Built CSS file not found in dist/assets.');
  process.exit(1);
}

const cssContent = fs.readFileSync(path.join(distAssetsDir, cssFile), 'utf8');

const result = await esbuild.build({
  entryPoints: [path.resolve(rootDir, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  write: false,
});

const jsBundle = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const portableHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>A Little Flower For You 🌸</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <style>${cssContent}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${jsBundle}</script>
  </body>
</html>
`;

const outPath = path.resolve(rootDir, 'A-Little-Flower-For-You.html');
fs.writeFileSync(outPath, portableHtml, 'utf8');
console.log(`Portable single-file HTML written to ${outPath} (${(portableHtml.length / 1024).toFixed(1)} KB)`);
