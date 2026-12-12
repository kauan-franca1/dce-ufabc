// Gera o mapa 3D dos campi a partir dos mapas oficiais da UFABC (PDFs vetoriais em www.ufabc.edu.br/a-ufabc/campi).
// Uso: node gerar-mapa.mjs <pasta com santo-andre.pdf e sbc.pdf> <pasta do site> [pasta de prova]
// Precisa de: npm i pdfjs-dist@4 sharp earcut (rode de uma pasta que tenha os três instalados)
// Saídas: mapa.json (prédios, pontos e rotas) e assets/site/chao-sa.webp, chao-sbc.webp (o chão de papel)
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import fs from 'fs';
const req = createRequire(process.cwd() + '/x.js');
const { getDocument, OPS: O } = await import(pathToFileURL(req.resolve('pdfjs-dist/legacy/build/pdf.mjs')));
const sharp = req('sharp'), ec = req('earcut'), earcut = ec.default || ec;
const [, , PDFS, SITE, PROVA] = process.argv;
const AM = '#211827', LI = '#BEA5FC', CR = '#F6F0E5';

// p: [número no mapa oficial, nome, curto, porta (x,y), altura, formas do prédio, tipo]. Coordenadas na prévia de 1600 px.
// Escala (esc, metros por unidade), portarias e entradas: OpenStreetMap, alinhado ao mapa oficial (erro de 3 a 7 m).
// Alturas em unidades: torres do Bloco A (40, 35 e 40 m), Bloco B (50 m) e andares dos blocos de SBC vêm do OpenStreetMap; as outras são ilustrativas.
// corta: calçadas de fora do campus, onde a rota não deve passar. ruas em unidades do mapa: [nome, x, y, ângulo, cor]
const CAMPI = {
  sa: {
    pdf: 'santo-andre', nome: 'Santo André', esc: .206, corta: [[980, 1630, 1260, 1800], [1180, 130, 1180, 215], [1060, 420, 1120, 620]], v: [150, 650, 2400, 2950],
    p: [
      [1, 'Portaria da Av. dos Estados', 'Portaria Estados', [1393, 818], 0, [], 'portaria'],
      [2, 'Parada do ônibus interunidades', 'Ônibus', [592, 1262], 34, [[530, 1250]], 'onibus'],
      [3, 'Portaria da Rua Abolição', 'Portaria Abolição', [640, 372], 22, [[650, 335]], 'portaria'],
      [4, 'Portaria da Rua Oratório', 'Portaria Oratório', [1318, 205], 0, [], 'portaria'],
      [5, 'Portaria e Torre do Relógio', 'Torre do Relógio', [352, 930], 170, [[331, 890]], 'portaria'],
      [6, 'Bloco A · Torre I', 'Torre I', [782, 803], 194, [[780, 700]], 'bloco'],
      [7, 'Bloco A · Torre II', 'Torre II', [955, 808], 170, [[955, 700]], 'bloco'],
      [8, 'Bloco A · Torre III', 'Torre III', [1127, 808], 194, [[1127, 700]], 'bloco'],
      [9, 'Bloco B', 'Bloco B', [1300, 808], 243, [[1300, 700]], 'bloco'],
      [10, 'Bloco C · Biblioteca', 'Biblioteca', [540, 672], 95, [[478, 610], [388, 700]], 'bloco'],
      [11, 'Bloco D · Restaurante Universitário', 'RU', [1168, 385], 62, [[1120, 330]], 'ru'],
      [12, 'Bloco E · Bloco Esportivo', 'Esportivo', [650, 945], 62, [[590, 1060]], 'bloco'],
      [13, 'Bloco K', 'Bloco K', [1310, 475], 55, [[1350, 480]], 'bloco'],
      [14, 'Bloco L', 'Bloco L', [962, 290], 100, [[860, 225]], 'bloco'],
    ],
    ruas: [['Av. dos Estados', 1010, 1790, -40, 1], ['Rio Tamanduateí', 1400, 1560, -38, 0], ['Rua Abolição', 530, 725, -45, 1], ['Rua Santa Adélia', 452, 1500, 73, 1], ['Rua Oratório', 1800, 148, 14, 1]],
  },
  sbc: {
    pdf: 'sbc', nome: 'São Bernardo', esc: .173, corta: [], v: [0, 900, 2551, 2500],
    p: [
      [1, 'Portaria da Alameda da Universidade · Parada do interunidades', 'Portaria Alameda', [1160, 770], 22, [[1260, 792], [1198, 797]], 'portaria'],
      [2, 'Portaria da Rua Arcturus', 'Portaria Arcturus', [1488, 88], 22, [[1460, 54]], 'portaria'],
      [3, 'Bloco Gama · Restaurante Universitário', 'RU', [1207, 574], 50, [[1140, 620]], 'ru'],
      [4, 'Bloco Beta', 'Beta', [1230, 405], 66, [[1330, 420]], 'bloco'],
      [5, 'Bloco Alfa', 'Alfa', [1165, 230], 84, [[1210, 180]], 'bloco'],
      [6, 'Bloco Delta', 'Delta', [1153, 359], 84, [[970, 350]], 'bloco'],
      [7, 'Bloco Ômega', 'Ômega', [303, 459], 80, [[330, 350]], 'bloco'],
      [8, 'Bloco Zeta', 'Zeta', [413, 490], 84, [[300, 538]], 'bloco'],
      [9, 'Bloco Tau (antigo Alfa 2)', 'Tau', [623, 490], 84, [[620, 538]], 'bloco'],
      [10, 'Reservatório Elevado', 'Reservatório', [1228, 296], 150, [[1228, 264]], 'bloco'],
    ],
    ruas: [['Alameda da Universidade', 1800, 1400, -90, 1], ['Rua Arcturus', 2120, 48, -2, 0]],
  },
};

const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
async function formas(arq) {
  const d = await getDocument({ data: new Uint8Array(fs.readFileSync(arq)), verbosity: 0 }).promise, p = await d.getPage(1), o = await p.getOperatorList(), alt = p.view[3];
  let m = [1, 0, 0, 1, 0, 0], f = '', st = [], path = null; const out = [];
  const hex = a => typeof a[0] === 'string' ? a[0] : '#' + [...a].slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  o.fnArray.forEach((fn, i) => {
    const a = o.argsArray[i];
    if (fn === O.save) st.push([m, f]); else if (fn === O.restore || fn === O.paintFormXObjectEnd) [m, f] = st.pop() || [m, f];
    else if (fn === O.paintFormXObjectBegin) { st.push([m, f]); if (a[0]) m = mul(m, a[0]); }
    else if (fn === O.transform) m = mul(m, a); else if (fn === O.setFillRGBColor) f = hex(a);
    else if (fn === O.constructPath) {
      const [ops, c] = a; let k = 0, subs = [], cur, x, y;
      const T = (X, Y) => [+(m[0] * X + m[2] * Y + m[4]).toFixed(1), +(alt - (m[1] * X + m[3] * Y + m[5])).toFixed(1)];
      const bz = (a1, b1, a2, b2, a3, b3) => { for (let t = 1; t <= 6; t++) { const u = t / 6, v = 1 - u; cur.push(T(v * v * v * x + 3 * v * v * u * a1 + 3 * v * u * u * a2 + u * u * u * a3, v * v * v * y + 3 * v * v * u * b1 + 3 * v * u * u * b2 + u * u * u * b3)); } x = a3; y = b3; };
      for (const op of ops) {
        if (op === O.moveTo) { cur = []; subs.push(cur); x = c[k++]; y = c[k++]; cur.push(T(x, y)); }
        else if (op === O.lineTo) { x = c[k++]; y = c[k++]; cur.push(T(x, y)); }
        else if (op === O.curveTo) { bz(...c.slice(k, k + 6)); k += 6; }
        else if (op === O.curveTo2) { bz(x, y, ...c.slice(k, k + 4)); k += 4; }
        else if (op === O.curveTo3) { bz(...c.slice(k, k + 4), c[k + 2], c[k + 3]); k += 4; }
        else if (op === O.rectangle) { const [X, Y, w, h] = c.slice(k, k + 4); k += 4; cur = [T(X, Y), T(X + w, Y), T(X + w, Y + h), T(X, Y + h)]; subs.push(cur); }
      }
      path = subs;
    } else if ([O.fill, O.eoFill, O.fillStroke].includes(fn) && path) { out.push({ c: f, p: path.filter(q => q.length > 2) }); path = null; }
    else if ([O.stroke, O.endPath].includes(fn)) path = null;
  });
  return out.filter(e => e.p.length);
}
const area = q => q.reduce((A, v, j) => { const w = q[(j + 1) % q.length]; return A + v[0] * w[1] - w[0] * v[1]; }, 0) / 2;
const dentro = (x, y, q) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [c, d] = q[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
// tira pontos repetidos e colineares
const limpa = q => { let r = q.filter((v, i) => { const w = q[(i + 1) % q.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 1.2; }); r = r.filter((v, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length]; return Math.abs((v[0] - a[0]) * (b[1] - a[1]) - (v[1] - a[1]) * (b[0] - a[0])) > 2.5 * Math.hypot(b[0] - a[0], b[1] - a[1]) * .4; }); return area(r) < 0 ? r.reverse() : r; };

const TIPO = { '#c4c5c7': 'piso', '#7b7c80': 'rua', '#535e5e': 'piso', '#a5a6a9': 'vaga', '#b0b1b3': 'piso', '#9b9c9f': 'piso', '#e2e2e3': 'piso2', '#74c762': 'verde', '#76c763': 'verde', '#43be7c': 'quadra', '#ff793f': 'quadra2', '#56d1ea': 'agua', '#25b4e7': 'agua', '#5bbbe6': 'rio' };
const saida = {};
for (const [id, C] of Object.entries(CAMPI)) {
  const F = await formas(PDFS + '/' + C.pdf + '.pdf'), [x0, y0, x1, y1] = C.v, K = (x1 - x0) / 1600, px = (x, y) => [x0 + x * K, y0 + y * K];
  const W = x1 - x0, H = y1 - y0;
  // prédios: formas claras dentro do campus
  const claras = F.filter(e => ['#ffffff', '#f5f6f6', '#f0f0f0'].includes(e.c)).flatMap(e => e.p.map(q => ({ q, c: e.c }))).filter(e => { const A = Math.abs(area(e.q)), X = e.q.map(v => v[0]), Y = e.q.map(v => v[1]); return A > 700 && A < 160000 && Math.min(...Y) > y0 && Math.max(...Y) < (id === 'sbc' ? 2230 : 2560) && Math.max(...X) < (id === 'sa' ? 2110 : 2500); });
  const usados = new Set(), predios = [];
  const poe = (e, n, h) => { const q = limpa(e.q); if (q.length < 3) return; usados.add(e); predios.push({ n, h, q: q.map(v => [Math.round(v[0] - x0), Math.round(v[1] - y0)]), t: earcut(q.flat()) }); };
  for (const [n, nome, , , h, fs_] of C.p) for (const s of fs_) {
    const [x, y] = px(...s), e = claras.filter(e => dentro(x, y, e.q)).sort((a, b) => Math.abs(area(b.q)) - Math.abs(area(a.q)))[0];
    if (!e) { if (!(id === 'sbc' && n === 10)) console.log('sem forma', id, n, nome, s); continue; }
    if (!usados.has(e)) poe(e, n, h);
  }
  if (id === 'sbc') { const a = F.find(e => e.c === '#25b4e7'); const [cx, cy] = px(1229, 264); poe({ q: Array.from({ length: 8 }, (_, i) => [cx + 17 * Math.cos(i * Math.PI / 4), cy + 17 * Math.sin(i * Math.PI / 4)]) }, 10, 170); }
  for (const e of claras) if (!usados.has(e) && Math.abs(area(e.q)) > 900) {
    const g = e.q.reduce((s, v) => [s[0] + v[0] / e.q.length, s[1] + v[1] / e.q.length], [0, 0]);
    if (predios.some(p => dentro(g[0] - x0, g[1] - y0, p.q))) continue;      // contorno repetido do mesmo prédio
    poe(e, 0, e.c === '#f0f0f0' ? 44 : 24);
  }
  // ---- chão de papel, nas três cores do guia ----
  const D = e => e.p.map(q => 'M' + q.map(v => (v[0] - x0).toFixed(1) + ' ' + (v[1] - y0).toFixed(1)).join('L') + 'Z').join('');
  const chao = F.filter(e => TIPO[e.c] && !(e.c === '#ffffff'));
  const ES = 2048 / W, estilo = { piso: LI, piso2: LI, rua: AM, vaga: 'url(#vaga)', verde: 'url(#verde)', quadra: LI, quadra2: LI, agua: 'url(#agua)', rio: 'url(#agua)' };
  const traco = { quadra: CR, quadra2: CR, piso2: AM, agua: AM, rio: AM };
  const sombra = predios.map(p => `<path d="M${p.q.map(v => v.join(' ')).join('L')}Z" fill="${AM}" opacity=".5" transform="translate(${10 + p.h * .1} ${14 + p.h * .14})"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="${Math.round(H * ES)}" viewBox="0 0 ${W} ${H}"><defs>
    <pattern id="verde" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="15" height="15" fill="${LI}"/><circle cx="4" cy="4" r="3" fill="${AM}"/><circle cx="11.5" cy="11.5" r="3" fill="${AM}"/></pattern>
    <pattern id="vaga" width="17" height="17" patternUnits="userSpaceOnUse"><rect width="17" height="17" fill="${LI}"/><path d="M0 0V17" stroke="${AM}" stroke-width="6"/></pattern>
    <pattern id="agua" width="44" height="18" patternUnits="userSpaceOnUse"><rect width="44" height="18" fill="${LI}"/><path d="M0 9q11-9 22 0t22 0" fill="none" stroke="${CR}" stroke-width="4.5"/></pattern></defs>
    ${chao.map(e => { const t = TIPO[e.c]; return `<path fill-rule="evenodd" d="${D(e)}" fill="${estilo[t]}"${traco[t] ? ` stroke="${traco[t]}" stroke-width="${t === 'quadra2' || t === 'quadra' ? 6 : 3}"` : ''}/>`; }).join('')}${sombra}</svg>`;
  const papel = await sharp(SITE + '/assets/site/papel-creme.jpg').resize(2048, Math.round(H * ES), { fit: 'cover' }).toBuffer();
  const tinta = await sharp(Buffer.from(svg)).png().toBuffer();
  // borda rasgada da folha
  let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, Hs = Math.round(H * ES), b = []; const anda = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) b.push([x + dx * i / n + (dy ? 4 + rnd() * 16 * (x ? -1 : 1) : 0), y + dy * i / n + (dx ? 4 + rnd() * 16 * (y ? -1 : 1) : 0)]); };
  anda(0, 0, 2048, 0, 46); anda(2048, 0, 0, Hs, 34); anda(2048, Hs, -2048, 0, 46); anda(0, Hs, 0, -Hs, 34);
  const rasgo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="${Hs}"><path d="M${b.map(v => v.map(n => n.toFixed(1)).join(' ')).join('L')}Z"/></svg>`);
  const comTinta = await sharp(papel).composite([{ input: tinta }, { input: papel, blend: 'multiply' }]).ensureAlpha().png().toBuffer();
  await sharp(comTinta).composite([{ input: rasgo, blend: 'dest-in' }]).webp({ quality: 72, alphaQuality: 70 }).toFile(`${SITE}/assets/site/chao-${id}.webp`);

  // ---- rotas: caminho mais curto numa grade, preferindo calçada a rua, estacionamento e gramado ----
  const G = 5, gw = Math.ceil(W / G), gh = Math.ceil(H / G), tom = { piso: 250, piso2: 250, rua: 120, vaga: 160, verde: 60, quadra: 40, quadra2: 40, agua: 0, rio: 0 };
  const corG = t => `rgb(${tom[t]},${tom[t]},${tom[t]})`;
  const gsvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gw}" height="${gh}" viewBox="0 0 ${gw * G} ${gh * G}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#000"/>${chao.map(e => `<path fill-rule="evenodd" d="${D(e)}" fill="${corG(TIPO[e.c])}"/>`).join('')}${predios.map(p => `<path d="M${p.q.map(v => v.join(' ')).join('L')}Z" fill="#000" stroke="#000" stroke-width="16"/>`).join('')}${C.corta.map(c => `<path d="M${c.join(' ')}" stroke="#000" stroke-width="16"/>`).join('')}</svg>`;
  const gr = await sharp(Buffer.from(gsvg)).greyscale().raw().toBuffer(), custo = v => v < 20 ? Infinity : v > 200 ? 1 : v > 140 ? 1.7 : v > 90 ? 2.2 : v > 50 ? 9 : 14;
  const passa = (x, y) => x < 0 || y < 0 || x >= gw || y >= gh ? Infinity : custo(gr[y * gw + x]);
  const perto = (x, y) => { x = Math.round(x / G); y = Math.round(y / G); for (let r = 0; r < 30; r++) { let m = null, d = 1e9; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (Math.max(Math.abs(a), Math.abs(c)) === r && passa(x + a, y + c) < 3) { const q = a * a + c * c; if (q < d) { d = q; m = [x + a, y + c]; } } if (m) return m; } return null; };
  function rota(a, b) {
    const N = gw * gh, g = new Float32Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), bal = [], K2 = 2, ini = a[1] * gw + a[0], fim = b[1] * gw + b[0]; g[ini] = 0; const add = (i, f) => { const k = f * K2 | 0; (bal[k] ||= []).push(i); }; add(ini, 0);
    for (let k = 0; k < bal.length; k++) for (let j = 0; bal[k] && j < bal[k].length; j++) {
      const i = bal[k][j], x = i % gw, y = (i - x) / gw; if (i === fim) { const r = []; for (let c = fim; c >= 0; c = de[c]) r.push([c % gw, c / gw | 0]); return r.reverse(); }
      if (g[i] * K2 < k - .001) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) {
        const c = passa(x + dx, y + dy); if (c === Infinity || (Math.abs(dx) + Math.abs(dy) > 1 && (passa(x + Math.sign(dx), y) === Infinity || passa(x, y + Math.sign(dy)) === Infinity))) continue;
        const n = i + dx + dy * gw, v = g[i] + Math.hypot(dx, dy) * c; if (v < g[n] - 1e-4) { g[n] = v; de[n] = i; add(n, v); }
      }
    }
    return null;
  }
  const livre = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2), c = []; for (let i = 0; i <= n; i++) c.push(passa(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n))); return c; };
  const custoPol = r => r.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - r[i][0], v[1] - r[i][1]) * passa(...v), 0);
  const estica = r => { const o = [r[0]]; let i = 0; while (i < r.length - 1) { let j = r.length - 1; for (; j > i + 1; j--) { const c = livre(r[i], r[j]); if (c.some(v => v === Infinity)) continue; const d = Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]), m = c.reduce((a, b) => a + b) / c.length; if (d * m <= custoPol(r.slice(i, j + 1)) * 1.03) break; } o.push(r[j]); i = j; } return o; };
  const pts = C.p.map(p => ({ p, g: perto(p[3][0] * K, p[3][1] * K) })), rotas = {}; pts.forEach(q => { if (!q.g) console.log('porta sem chão', id, q.p[1]); });
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const r = rota(pts[i].g, pts[j].g); if (!r) { console.log('SEM ROTA', id, pts[i].p[1], pts[j].p[1]); continue; } rotas[pts[i].p[0] + '-' + pts[j].p[0]] = estica(r).flatMap(v => [v[0] * G, v[1] * G]); }
  saida[id] = { nome: C.nome, w: W, h: H, pontos: C.p.map((p, i) => { const b = predios.filter(q => q.n === p[0]), c = b.length ? b[0].q.reduce((s, v) => [s[0] + v[0] / b[0].q.length, s[1] + v[1] / b[0].q.length], [0, 0]) : [p[3][0] * K, p[3][1] * K]; return { n: p[0], nome: p[1], curto: p[2], tipo: p[6], x: Math.round(c[0]), y: Math.round(c[1]), h: p[4], porta: pts[i].g.map(v => v * G) }; }), esc: C.esc, ruas: C.ruas, predios, rotas };
  console.log(id, 'prédios', predios.length, 'rotas', Object.keys(rotas).length, (fs.statSync(`${SITE}/assets/site/chao-${id}.webp`).size / 1024 | 0) + 'KB');
  if (PROVA) { const S = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="${Hs}" viewBox="0 0 ${W} ${H}">${predios.map(p => `<path d="M${p.q.map(v => v.join(' ')).join('L')}Z" fill="${CR}" stroke="${AM}" stroke-width="4"/>`).join('')}${Object.values(rotas).map(r => `<path d="M${r.join(' ')}" fill="none" stroke="#e00" stroke-width="4" opacity=".55"/>`).join('')}${saida[id].pontos.map(p => `<circle cx="${p.porta[0]}" cy="${p.porta[1]}" r="12" fill="#00c"/><text x="${p.x}" y="${p.y}" font-size="46" font-weight="bold" font-family="Arial" fill="#00c">${p.n}</text>`).join('')}</svg>`; await sharp(await sharp(`${SITE}/assets/site/chao-${id}.webp`).flatten({ background: AM }).composite([{ input: Buffer.from(S) }]).png().toBuffer()).resize(1400).png().toFile(`${PROVA}/prova-${id}.png`); }
}
fs.writeFileSync(SITE + '/mapa.json', JSON.stringify(saida)); console.log('mapa.json', (fs.statSync(SITE + '/mapa.json').size / 1024 | 0) + 'KB');
