// Gera as imagens da capa de Natal a partir das gravuras do DCE.
// Uso: npm i sharp (em qualquer pasta, com NODE_PATH apontando para ela) e node tools/gerar-natal.js [pasta-de-prova]
// Saídas em assets/site/: lobo-natal.webp (parado), lobo-natal-pecas.webp (folha usada na animação), predio-papel.webp
const sharp = require('sharp'), path = require('path'), fs = require('fs');
const RAIZ = path.join(__dirname, '..'), SITE = RAIZ + '/assets/site/', PROVA = process.argv[2];
const AM = '#211827', LI = '#BEA5FC', CR = '#F6F0E5';
const TOPO = 150, LADO = 20, W = 840, H = 845 + TOPO; // margem para o gorro
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const r1 = n => n.toFixed(1);

// hachuras curtas, no mesmo gesto da gravura
function hachura(n, caixa, ang, comp, larg, cor) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = caixa[0] + rnd() * (caixa[2] - caixa[0]), y = caixa[1] + rnd() * (caixa[3] - caixa[1]), a = ang + (rnd() - .5) * .4, c = comp * (.5 + rnd()), w = larg * (.5 + rnd() * .8);
    const dx = Math.cos(a) * c, dy = Math.sin(a) * c, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    d += `M${r1(x)} ${r1(y)}Q${r1(x + dx / 2 + nx)} ${r1(y + dy / 2 + ny)} ${r1(x + dx)} ${r1(y + dy)}Q${r1(x + dx / 2 - nx)} ${r1(y + dy / 2 - ny)} ${r1(x)} ${r1(y)}Z`;
  }
  return `<path d="${d}" fill="${cor}"/>`;
}
// pelúcia: contorno em tufos ao redor de uma linha grossa
function pelucia(pts, raio) {
  let c = '', t = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / (raio * .55)));
    for (let k = 0; k < n; k++) { const f = k / n; c += `<circle cx="${r1(x0 + (x1 - x0) * f)}" cy="${r1(y0 + (y1 - y0) * f)}" r="${r1(raio * (.86 + rnd() * .22))}"/>`; }
  }
  const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), cx = [Math.min(...X) - raio, Math.min(...Y) - raio, Math.max(...X) + raio, Math.max(...Y) + raio], id = 'p' + (s % 99999);
  for (let i = 0; i < pts.length * 34; i++) {
    const k = rnd() * (pts.length - 1), j = Math.floor(k), f = k - j, a = rnd() * 6.283, R = raio * (.25 + rnd() * .62);
    const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f + Math.cos(a) * R, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f + Math.sin(a) * R, b = raio * .3;
    t += `M${r1(x)} ${r1(y)}q${r1(Math.cos(a + .7) * b)} ${r1(Math.sin(a + .7) * b)} ${r1(Math.cos(a + .2) * b * 1.5)} ${r1(Math.sin(a + .2) * b * 1.5)}`;
  }
  return `<g fill="${AM}" stroke="${AM}" stroke-width="9">${c}</g><clipPath id="${id}"><rect x="${cx[0]}" y="${cx[1]}" width="${cx[2] - cx[0]}" height="${cx[3] - cx[1]}"/></clipPath><g fill="${CR}">${c}</g><path clip-path="url(#${id})" d="${t}" fill="none" stroke="${AM}" stroke-width="2.6" stroke-linecap="round"/>`;
}

// ---- gorro (coordenadas da gravura, y negativo = acima da cabeça) ----
// o gorro é largo e veste as duas orelhas; a ponta cai para trás, a favor do vento
const CONE = 'M584 146C574 88 594 26 640 -20C614 -30 590 -24 566 -4C572 -62 648 -102 706 -74C756 -46 780 62 768 156Z';
const gorroFundo = `<clipPath id="cone"><path d="${CONE}"/></clipPath><path d="${CONE}" fill="${AM}" stroke="${AM}" stroke-width="7" stroke-linejoin="round"/>
  <g clip-path="url(#cone)">${hachura(34, [596, 20, 640, 120], 1.75, 34, 2.4, LI)}${hachura(40, [640, -30, 700, 110], 1.6, 38, 2.6, LI)}${hachura(40, [700, -40, 756, 120], 1.42, 38, 2.6, LI)}${hachura(18, [590, -66, 690, -36], -.25, 26, 2, LI)}
  <path d="M640 -20C660 -14 676 0 684 18M606 -42C632 -44 654 -38 670 -24" stroke="${LI}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
  ${pelucia([[556, 14], [558, 16]], 31)}`;
const gorroAba = pelucia([[590, 148], [628, 142], [668, 130], [706, 122], [740, 132], [764, 158]], 26);

// ---- volta do cachecol no pescoço ----
const VOLTA = 'M538 150C560 130 586 118 604 128C606 178 628 226 676 262C686 290 676 330 650 352C588 322 546 246 538 150Z';
const volta = `<clipPath id="vv"><path d="${VOLTA}"/></clipPath><path d="${VOLTA}" fill="${LI}" stroke="${AM}" stroke-width="7" stroke-linejoin="round"/>
 <g clip-path="url(#vv)"><path d="M570 120C574 206 606 280 664 326" stroke="${AM}" stroke-width="16" fill="none"/><path d="M590 118C594 190 620 244 676 288" stroke="${CR}" stroke-width="7" fill="none"/>
 ${hachura(60, [536, 130, 600, 330], 1.1, 26, 2.2, AM)}${hachura(26, [610, 270, 680, 350], .7, 24, 2.4, AM)}</g>`;

// ---- tira do cachecol: vira a ponta que voa (textura da malha) ----
const TW = 900, TH = 84;
let tira = `<rect width="${TW}" height="${TH}" rx="4" fill="${LI}"/>`;
for (const [x, w, c] of [[360, 46, AM], [406, 46, CR], [500, 46, AM], [546, 46, CR], [640, 46, AM], [686, 46, CR], [732, 46, AM]]) tira += `<rect x="${x}" width="${w}" height="${TH}" fill="${c}"/>`;
tira += hachura(120, [0, 8, 800, TH - 8], 0, 24, 1.7, AM) + `<path d="M0 4H${TW - 70}M0 ${TH - 4}H${TW - 70}" stroke="${AM}" stroke-width="8"/>`;
let furos = ''; for (let i = 0; i < 9; i++) { const y = i * 9.8 + 3; furos += `<path d="M${TW - 74} ${y - 5}L${TW - 8 - rnd() * 22} ${y - 2}V${y + 4}L${TW - 74} ${y + 5}Z" fill="#fff"/>`; }
tira += `<rect x="${TW - 78}" width="8" height="${TH}" fill="${AM}"/>` + `<path d="${Array.from({ length: 9 }, (_, i) => `M${TW - 72} ${i * 9.8 + 3}H${TW - 14}`).join('')}" stroke="${AM}" stroke-width="2.5"/>`;

const svg = (w, h, m) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${m}</svg>`);
const naBase = m => svg(W, H, `<g transform="translate(${LADO} ${TOPO})">${m}</g>`);

// ---- peças da animação: cada pata é uma malha; a parte de cima dela não se mexe, então não há emenda ----
const PECAS = {
  tronco: '-20,-150 820,-150 820,470 596,470 578,478 540,486 500,486 480,472 440,478 425,468 400,470 300,450 297,486 262,492 215,500 206,512 188,506 150,503 131,512 117,556 103,594 80,618 60,640 0,690 -20,690',
  t1: '140,440 212,440 212,512 130,632 100,690 70,790 120,790 120,845 5,845 5,780 40,650 62,640 85,618 108,600 124,556 136,512',
  t2: '168,410 306,400 306,640 312,705 362,778 384,802 404,804 456,802 470,845 345,845 330,800 240,700 246,560 205,505',
  d1: '408,440 500,440 500,512 462,545 436,640 412,722 406,790 470,800 470,845 388,836 368,782 364,720 385,640 405,545 408,480',
  d2: '488,400 596,400 580,505 640,590 712,680 760,765 800,790 800,835 725,835 694,765 655,705 560,590 486,528',
};
(async () => {
  const base = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: SITE + 'lobo-andando.webp', left: LADO, top: TOPO }]).png().toBuffer();
  // apaga as duas orelhas, que ficam dentro do gorro
  const semOrelha = await sharp(base).composite([{ input: naBase('<path d="M582 -150H800V118L738 118 712 112 600 150 586 112Z" fill="#fff"/>'), blend: 'dest-out' }]).png().toBuffer();
  const lobo = await sharp(semOrelha).composite([{ input: naBase(volta) }, { input: naBase(gorroFundo) }, { input: naBase(gorroAba) }]).png().toBuffer();

  const out = [];
  for (const [nome, pol] of Object.entries(PECAS)) {
    const n = pol.split(/[ ,]/).map(Number), X = n.filter((_, i) => !(i % 2)), Y = n.filter((_, i) => i % 2);
    const x = Math.max(0, Math.min(...X) + LADO), y = Math.max(0, Math.min(...Y) + TOPO), w = Math.min(W, Math.max(...X) + LADO) - x, h = Math.min(H, Math.max(...Y) + TOPO) - y;
    const rec = await sharp(lobo).composite([{ input: naBase(`<polygon points="${pol}" fill="#fff"/>`), blend: 'dest-in' }]).png().toBuffer();
    out.push({ nome, x, y, w, h, buf: await sharp(rec).extract({ left: x, top: y, width: w, height: h }).png().toBuffer() });
  }
  let cx = 0; const t = out[0], y1 = t.h + 6, comp = [{ input: t.buf, left: 0, top: 0 }]; t.sx = t.sy = 0;
  for (const p of out.slice(1)) { p.sx = cx; p.sy = y1; cx += p.w + 6; comp.push({ input: p.buf, left: p.sx, top: p.sy }); }
  const y2 = y1 + Math.max(...out.slice(1).map(p => p.h)) + 6, FW = Math.max(W, cx, TW), FH = y2 + TH;
  // a franja tem fundo transparente: recorta a tira
  const tiraPng = await sharp(svg(TW, TH, tira)).composite([{ input: svg(TW, TH, `<rect width="${TW - 70}" height="${TH}" fill="#fff"/>${furos}`), blend: 'dest-in' }]).png().toBuffer();
  comp.push({ input: tiraPng, left: 0, top: y2 });
  await sharp({ create: { width: FW, height: FH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comp).webp({ quality: 82, alphaQuality: 90 }).toFile(SITE + 'lobo-natal-pecas.webp');
  await sharp(lobo).webp({ quality: 82, alphaQuality: 90 }).toFile(SITE + 'lobo-natal.webp');

  // prédio da UFABC: recorte de papel creme com a tinta ameixa, passa no fundo junto com os pinheiros
  const B = RAIZ + '/assets/marca/foto-predio-', m = await sharp(B + 'base.webp').metadata();
  const pinta = async (f, cor) => sharp({ create: { width: m.width, height: m.height, channels: 4, background: cor } }).composite([{ input: await sharp(f).png().toBuffer(), blend: 'dest-in' }]).png().toBuffer();
  await sharp(await pinta(B + 'base.webp', CR)).composite([{ input: await pinta(B + 'tinta.webp', AM) }]).webp({ quality: 70, alphaQuality: 80 }).toFile(SITE + 'predio-papel.webp');

  console.log('folha', FW, FH, 'tira', y2, JSON.stringify(Object.fromEntries(out.map(p => [p.nome, [p.x, p.y, p.w, p.h, p.sx, p.sy]]))));
  for (const f of ['lobo-natal-pecas', 'lobo-natal', 'predio-papel']) { console.log(f, (fs.statSync(SITE + f + '.webp').size / 1024 | 0) + 'KB'); if (PROVA) await sharp(SITE + f + '.webp').flatten({ background: f[0] === 'p' ? AM : LI }).png().toFile(PROVA + '/' + f + '.png'); }
})();
