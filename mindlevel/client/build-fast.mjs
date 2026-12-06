import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';

const t0 = performance.now();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
const assetsDir = path.join(distDir, 'assets');
const publicDir = path.join(__dirname, 'public');

function readEnvValue(key) {
  if (process.env[key] !== undefined) return process.env[key];
  for (const envFile of [path.join(__dirname, '.env'), path.resolve(__dirname, '..', '.env')]) {
    if (!fs.existsSync(envFile)) continue;
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      if (k === key) {
        return trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
  return '';
}

const viteApiUrl = readEnvValue('VITE_API_URL');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

if (fs.existsSync(publicDir)) {
  fs.cpSync(publicDir, distDir, { recursive: true });
}

// 1. Compile Tailwind v4 CSS natively via @tailwindcss/oxide + @tailwindcss/node
const cssPath = path.join(__dirname, 'src', 'index.css');
const rawCss = fs.readFileSync(cssPath, 'utf8');

const ignoreCssPlugin = {
  name: 'ignore-css',
  setup(build) {
    build.onResolve({ filter: /\.css$/ }, (args) => ({
      path: args.path,
      namespace: 'ignore-css',
    }));
    build.onLoad({ filter: /.*/, namespace: 'ignore-css' }, () => ({
      contents: '',
      loader: 'js',
    }));
  },
};

const [compiler, jsResult] = await Promise.all([
  compile(rawCss, { base: path.dirname(cssPath), onDependency() {} }),
  esbuild.build({
    entryPoints: [path.join(__dirname, 'src', 'main.tsx')],
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    minify: true,
    treeShaking: true,
    jsx: 'automatic',
    outdir: assetsDir,
    entryNames: '[name]-[hash]',
    chunkNames: '[name]-[hash]',
    metafile: true,
    plugins: [ignoreCssPlugin],
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env.VITE_API_URL': JSON.stringify(viteApiUrl),
    },
  }),
]);

const scanner = new Scanner({
  sources: [
    { base: path.join(__dirname, 'src'), pattern: '**/*.{ts,tsx,js,jsx}', negated: false },
    { base: __dirname, pattern: 'index.html', negated: false },
  ],
});
const candidates = scanner.scan();
const builtCss = compiler.build(candidates);
const optimizedCss = optimize(builtCss, { minify: true }).code;

const cssHash = crypto.createHash('sha256').update(optimizedCss).digest('hex').slice(0, 8);
const cssFileName = `index-${cssHash}.css`;
fs.writeFileSync(path.join(assetsDir, cssFileName), optimizedCss);

// Locate main entry output from esbuild metafile
const outputs = Object.entries(jsResult.metafile.outputs);
const mainOut = outputs.find(([, meta]) => meta.entryPoint && meta.entryPoint.endsWith('main.tsx'));
const mainJsFileName = mainOut ? path.basename(mainOut[0]) : 'main.js';

// 2. Generate dist/index.html
const htmlTemplate = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const finalHtml = htmlTemplate.replace(
  '<script type="module" src="/src/main.tsx"></script>',
  `<link rel="stylesheet" href="/assets/${cssFileName}" />\n    <script type="module" src="/assets/${mainJsFileName}"></script>`
);
fs.writeFileSync(path.join(distDir, 'index.html'), finalHtml);

const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
console.log(`MINDLEVEL fast production build complete in ${elapsedSec}s -> dist/assets/${mainJsFileName} + ${cssFileName}`);
