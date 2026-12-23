// Builds the gate fixture as a static site the way a product's Pages build does: one bundle, every route
// materialised as its own index.html (so a deep link answers 200 on a static host), a 404.html, and one artifact.
// A plant directory is a copy of the clean site with `window.__PLANT__` set and, for build-level plants, a file
// removed or replaced.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_BOOT_SCRIPT } from '../../dist/keys.js';

const here = dirname(fileURLToPath(import.meta.url));
export const ROUTES = ['app', 'introduction', 'methodology', 'implementation', 'experiments', 'benchmark', 'console', 'story/measure', 'story/phase', 'story/decision'];

function page(plant) {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GateFixture</title>
<link rel="icon" href="data:,">
<script>${THEME_BOOT_SCRIPT}</script>
<script>window.__PLANT__=${JSON.stringify(plant)};</script>
<link rel="stylesheet" href="/assets/app.css">
</head>
<body><div id="root"></div><script type="module" src="/assets/app.js"></script></body>
</html>
`;
}

export async function buildFixture(outDir) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, 'assets'), { recursive: true });
  await build({
    entryPoints: { app: join(here, 'app.tsx') },
    bundle: true,
    format: 'esm',
    outdir: join(outDir, 'assets'),
    jsx: 'automatic',
    minify: true,
    logLevel: 'error',
    loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  writeFileSync(join(outDir, 'index.html'), page(''));
  for (const r of ROUTES) {
    mkdirSync(join(outDir, r), { recursive: true });
    writeFileSync(join(outDir, r, 'index.html'), page(''));
  }
  writeFileSync(join(outDir, '404.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found</title></head><body><p>Not found</p></body></html>\n');
  mkdirSync(join(outDir, 'data'), { recursive: true });
  writeFileSync(join(outDir, 'data', 'artifact.json'), JSON.stringify({ cases: 3 }));
  // the three illustrations of the executive view, as a product's site serves them
  mkdirSync(join(outDir, 'executive'), { recursive: true });
  for (const f of ['pain', 'situation', 'proposal']) cpSync(join(here, 'executive', `${f}.svg`), join(outDir, 'executive', `${f}.svg`));
}

export function makePlant(cleanDir, plantDir, plant) {
  rmSync(plantDir, { recursive: true, force: true });
  cpSync(cleanDir, plantDir, { recursive: true });
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const f = join(d, n);
      if (statSync(f).isDirectory()) walk(f);
      else if (n === 'index.html') writeFileSync(f, readFileSync(f, 'utf8').replace('window.__PLANT__="";', `window.__PLANT__=${JSON.stringify(plant)};`));
    }
  };
  walk(plantDir);
  if (plant === 'deeplink') rmSync(join(plantDir, 'methodology'), { recursive: true, force: true });
  if (plant === 'showcase-anchor-occlusion') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\n[data-caos-callout="feed"] { left: calc(22% - 92px) !important; top: calc(45% - 34px) !important; }\n');
  }
  // shell 0.24.0 (known defects 58 and 59): a card that covers another only on a phone, a card widened for the longer Spanish text
  // only in Spanish, and a callout whose state label is hidden (its state shown by the colour of its border alone)
  if (plant === 'showcase-overlap-mobile') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\n@media (max-width: 500px) { [data-caos-callout="recovery"] { left: 50% !important; top: 8px !important; transform: translateX(-50%); } }\n');
  }
  if (plant === 'showcase-overlap-es') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\nhtml[lang="es"] [data-caos-callout="power"], html[lang="es"] [data-caos-callout="recovery"] { left: 50% !important; top: 8px !important; transform: translateX(-50%) !important; }\n');
  }
  if (plant === 'showcase-hidden-es') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\nhtml[lang="es"] [data-caos-callout] { display:none!important; }\n');
  }
  // SHG-119 (issue 303): a second header line only in Spanish takes the stage and its panel under the share of the viewport, in Spanish alone
  if (plant === 'showcase-tall-header-es') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\nhtml[lang="es"] .caos-story-heading::after { content: "segunda"; display: block; height: 72px; }\n');
  }
  if (plant === 'showcase-state-colour-only') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\n[data-callout-state-label] { display: none !important; }\n');
  }
  if (plant === 'showcase-unit-hidden') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\n[data-caos-callout="feed"] strong small { display: none !important; }\n');
  }
  if (plant === 'showcase-value-clipped') {
    writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') +
      '\n[data-caos-callout="feed"] strong { max-width: 1px !important; white-space: nowrap !important; overflow: hidden !important; }\n');
  }
  // the plants of the executive view that are defects of an illustration file
  const svg = (name, edit) => writeFileSync(join(plantDir, 'executive', `${name}.svg`), edit(readFileSync(join(plantDir, 'executive', `${name}.svg`), 'utf8')));
  if (plant === 'exec-illustration-missing') rmSync(join(plantDir, 'executive', 'proposal.svg'));
  // the plants of the animated illustration (shell 0.14.0): the file loses its reduced-motion block, keeps a block that stops
  // nothing, or plays for longer than the limit
  if (plant === 'anim-no-reduced') svg('pain', (x) => x.replace(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\}\s*\}/, ''));
  if (plant === 'anim-keeps-moving') svg('pain', (x) => x.replace('animation: none;', 'animation-play-state: running;'));
  if (plant === 'anim-too-long') svg('pain', (x) => x.replaceAll(' 4s ', ' 11s '));
  // the plants of the review fixes: an animated img drawing without its block, and CSS that hides what a flip card holds
  if (plant === 'anim-img-no-block') writeFileSync(join(plantDir, 'animated-figure.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><style>@keyframes grow { from { opacity: 0.2; } to { opacity: 1; } } .a { animation: grow 3s ease-in-out infinite; }</style><rect class="a" x="20" y="20" width="160" height="60" fill="#888"/></svg>');
  const css = (extra) => writeFileSync(join(plantDir, 'assets', 'app.css'), readFileSync(join(plantDir, 'assets', 'app.css'), 'utf8') + '\n' + extra);
  // SHG-101: retain the actual chart and a body taller than its floor; only its outer figure is made too short.
  if (plant === 'plotcard-region-overflow') css('.caos-plot.fill { flex:none !important; height:180px !important; } .caos-plot.fill > .caos-plot-body { flex:none !important; height:405px !important; }');
  if (plant === 'exec-deck-hidden-cards') css('.caos-exec-cs > [data-deck-card]:nth-child(n+2) { display: none !important; }');
  if (plant === 'exec-flip-content-hidden') css('.caos-flip-content { display: none !important; }');
  if (plant === 'exec-illustration-colour') svg('pain', (x) => x.replaceAll('var(--color-fg)', '#1f77b4'));
  if (plant === 'exec-illustration-chart') svg('situation', (x) => x.replace('<svg ', '<svg data-chart="true" '));
  if (plant === 'exec-illustration-label-outside') {
    const extra = (lang, text) => `  <text data-lang="${lang}" x="440" y="40" font-size="15" fill="var(--color-fg)">${text}</text>
`;
    svg('pain', (x) => x.replace('</svg>', `${extra('en', 'Past the edge of the drawing')}${extra('es', 'Fuera del borde del dibujo')}</svg>`));
  }
  // SHG-076/078: keep the real clean illustration, tokens, captions and language filtering intact.
  // Add only the adversarial label: the old local-box/root-width shortcuts would accept both defects.
  if (plant === 'exec-illustration-transformed-outside') {
    svg('pain', (x) => x.replace('</svg>', `
  <g transform="translate(600 0)">
    <text data-lang="en" x="20" y="40" font-size="18" fill="var(--color-fg)">Translated outside</text>
    <text data-lang="es" x="20" y="40" font-size="18" fill="var(--color-fg)">Trasladado fuera</text>
  </g></svg>`));
  }
  if (plant === 'exec-illustration-scaled-tiny-text') {
    svg('pain', (x) => x.replace('</svg>', `
  <g transform="translate(40 20) scale(.25)">
    <text data-lang="en" x="20" y="40" font-size="18" fill="var(--color-fg)">Scaled tiny label</text>
    <text data-lang="es" x="20" y="40" font-size="18" fill="var(--color-fg)">Texto reducido</text>
  </g></svg>`));
  }
  // SHG-076 legitimate inverse: local x=-160 is outside, but root x=40 is inside after translation.
  if (plant === 'legit-exec-illustration-transformed-inside') {
    svg('pain', (x) => x.replace('</svg>', `
  <g transform="translate(200 0)">
    <text data-lang="en" x="-160" y="40" font-size="18" fill="var(--color-fg)">Translated inside</text>
    <text data-lang="es" x="-160" y="40" font-size="18" fill="var(--color-fg)">Trasladado dentro</text>
  </g></svg>`));
  }
  if (plant === 'fallback-json') writeFileSync(join(plantDir, 'data', 'artifact.json'), readFileSync(join(plantDir, 'index.html')));
  return plantDir;
}
