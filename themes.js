// Three looks. A theme changes the room, the type and the paper of the built-in models; what people fold stays as they chose it.
import { MODELS, FOLDS } from './folds.js';
import { CREATURES } from './creatures.js';
import { CLASSICS } from './classics.js';
import { LOOKS } from './custom.js';
MODELS.splice(1, 0, ...CREATURES); MODELS.push(...CLASSICS);
const D = '#1c1830', W = '#ffffff', M = '#17151f';
// id: [background, text, paper, other side, shine]
const PLAY = { wyrm: ['#f4b81a', D, '#2f8f55', '#7cc98a'], swan: ['#2546b5', W, '#ffffff', '#bcd6f2'], dragon: ['#5b3f8f', W, '#45b884', '#ffe08a'], elephant: ['#f7a24b', D, '#5a6fc0', '#ffffff'], whale: ['#bfe6dc', D, '#1f6fb8', '#ffffff'], penguin: ['#c8412a', W, '#2b2b45', '#ffffff'], kabuto: ['#f4b81a', D, '#24407f', '#ffffff'], crane: ['#fbf8fc', D, '#d9322b', '#ffffff'], cat: ['#ef8fae', D, '#2b2740', '#f7d9e2'], plane: ['#d9322b', W, '#ffffff', '#ffe3dc'], cup: ['#8cc9e6', D, '#e4572e', '#fff4e2'], dog: ['#2f7d5b', W, '#e9a23b', '#fff6e6'],
  wyvern: ['#ffd9c2', D, '#d3262b', '#d3262b'], boat: ['#8cc9e6', D, '#ffffff', '#e4572e'], box: ['#2f7d5b', W, '#f4b81a', '#fff4e2'], house: ['#bfe6dc', D, '#d9322b', '#ffe08a'], bird: ['#24407f', W, '#f4b81a', '#ffffff'], frog: ['#f7a24b', D, '#3f9b5a', '#d8efb0'], butterfly: ['#bfe6dc', D, '#7a4fb5', '#ffd1e0'], heart: ['#fbf8fc', D, '#d9322b', '#ffb9c4'], fox: ['#2f7d5b', W, '#ee7a2c', '#ffffff'], rabbit: ['#ef8fae', D, '#ffffff', '#f7d9e2'], tulip: ['#8cc9e6', D, '#e8447a', '#ffd98a'], hat: ['#c8412a', W, '#8cc9e6', '#ffffff'], shirt: ['#f4b81a', D, '#2f6fc0', '#ffffff'], tree: ['#5b3f8f', W, '#45b884', '#e8f7d0'] };
const SOFT = { wyrm: ['#e2ece6', M, '#5c9673', '#a3c9ad', .4], swan: ['#dde5f0', M, '#fbfaf7', '#b9cbe0', .2], dragon: ['#e6e0f0', M, '#5fa588', '#f0d9a0', .45], elephant: ['#f2e6d8', M, '#8b96b8', '#f7f4ee', .4], whale: ['#d9e9e8', M, '#5f8fb8', '#f3f6f8', .45], penguin: ['#efe3de', M, '#4c4a60', '#ffffff', .35], kabuto: ['#f1e9d2', M, '#4a5f94', '#f4f1e8', .45], crane: ['#f3dfdc', M, '#c85a50', '#fbf3ee', .4], cat: ['#efdde6', M, '#6b6480', '#e8dde6', .4], plane: ['#e2e8ec', M, '#fbfbfa', '#dfe7ee', .2], cup: ['#dcebf0', M, '#dd8468', '#fbf1e6', .4], dog: ['#e0ebe2', M, '#d9a860', '#fbf4e6', .4],
  wyvern: ['#e6e0f0', M, '#b5525a', '#c0666c', .4], boat: ['#d9e9e8', M, '#fbfaf7', '#d97f6a', .3], box: ['#e0ebe2', M, '#d9b566', '#fbf4e6', .4], house: ['#e2ece6', M, '#c97468', '#f3dfae', .35], bird: ['#dde5f0', M, '#d9b566', '#fbf6e8', .4], frog: ['#f1e9d2', M, '#7fa878', '#e9f0d8', .35], butterfly: ['#e2ece6', M, '#9c88bd', '#f2dfe8', .4], heart: ['#f3dfdc', M, '#cf6a70', '#f7d3d4', .35], fox: ['#e0ebe2', M, '#d98a54', '#fdf6ee', .35], rabbit: ['#efdde6', M, '#fbfaf7', '#ecd3dc', .2], tulip: ['#dcebf0', M, '#d9809c', '#f8e6c4', .35], hat: ['#efe3de', M, '#8fb3c9', '#fbfaf7', .3], shirt: ['#f2e6d8', M, '#6f8fbd', '#f7f4ee', .35], tree: ['#e6e0f0', M, '#6aa588', '#eaf3de', .4] };
const DARK = { wyvern: ['#b3474a', '#c25a5a', .8], boat: ['#e9ebef', '#a9685c', .7], box: ['#cfae74', '#efe8da', .75], house: ['#a5655d', '#dcc48f', .7], bird: ['#c9ced6', '#8a93a3', .8], frog: ['#6f8f78', '#d9dccb', .7], butterfly: ['#8d80a8', '#e3d4dd', .75], heart: ['#b06a68', '#ecd9d4', .75], fox: ['#c08a62', '#f2ece2', .65], rabbit: ['#dfe0e4', '#c7a9b0', .45], tulip: ['#b98094', '#e8d9b6', .7], hat: ['#8fa3b5', '#eceef1', .7], shirt: ['#5f7394', '#e9ebef', .7], tree: ['#5d7f6e', '#c9d8c4', .7] };
for (const m of CLASSICS) [m.paper, m.back, m.shine] = DARK[m.id];
const NIGHT = Object.fromEntries(MODELS.map(m => [m.id, [m.bg, m.ink, m.paper, m.back, m.shine]]));
export const THEMES = {
  night: { name: 'Night', about: 'Black, with metallic paper', swatch: ['#0b0b0d', '#d8bd86'], bar: '#0b0b0d', models: NIGHT, looks: LOOKS.map(() => ['#0b0b0d', '#f3f2ef']), folds: ['#0b0b0d', '#d8bd86', '#dcdfe5', .6], room: { floor: .55, light: 1.05, back: .17 } },
  soft: { name: 'Mist', about: 'Quiet and light, with soft colours', swatch: ['#e6e0f0', '#5fa588'], bar: '#f6f4f8', models: SOFT, looks: ['#dde5f0', '#e6e0f0', '#dcebf0', '#f1e9d2', '#d9e9e8', '#f2e6d8', '#dde5f0', '#efdde6'].map(b => [b, M]), folds: ['#e6e0f0', '#7d8fc4', '#fbfaf7', .35], room: { floor: .2, light: 1.22, back: .6 } },
  play: { name: 'Play', about: 'Bright colours and round shapes', swatch: ['#f4b81a', '#2546b5'], bar: '#fdeef2', models: PLAY, looks: [['#2546b5', W], ['#2f7d5b', W], ['#8cc9e6', D], ['#f4b81a', D], ['#c8412a', W], ['#5b3f8f', W], ['#24407f', W], ['#ef8fae', D]], folds: ['#f4b81a', '#2546b5', '#ffffff', 0], room: { floor: .24, light: 1.32, back: .8 } },
};
const KEY = 'crease-theme';
export let theme = (() => { try { return THEMES[localStorage.getItem(KEY)] ? localStorage.getItem(KEY) : 'night'; } catch { return 'night'; } })();
export const room = () => THEMES[theme].room;
export function setTheme(id, save = true) {
  theme = id; const T = THEMES[id], root = document.documentElement; root.dataset.theme = id;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', T.bar);
  for (const m of MODELS) { const [bg, ink, paper, back, shine = 0] = T.models[m.id]; Object.assign(m, { bg, ink, paper, back, shine, eye: lum(paper) < 70 ? '#ffffff' : '#0b0b0d' }); }
  for (const f of FOLDS) { const [bg, paper, back, shine] = T.folds; Object.assign(f, { bg, paper, back, shine, pattern: 'plain' }); }
  LOOKS.forEach((l, i) => { [l.bg, l.ink] = T.looks[i]; });
  if (save) try { localStorage.setItem(KEY, id); } catch {}
}
export const lum = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
setTheme(theme, false);
