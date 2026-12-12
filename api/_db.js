// Ajudantes compartilhados pelas funções da API (arquivos com "_" não viram rota na Vercel).
// Banco: Supabase (tabelas e funções em supabase/schema.sql).
// A conexão vem das variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY, criadas pela integração Supabase da Vercel.
const crypto = require('crypto');

const SB_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

async function sb(caminho, corpoJson, extra = {}) {
  if (!SB_URL || !SB_KEY) { const e = new Error('banco não configurado'); e.status = 503; throw e; }
  const r = await fetch(SB_URL + '/rest/v1/' + caminho, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', ...extra },
    body: JSON.stringify(corpoJson)
  });
  if (!r.ok) {
    // o detalhe do erro pode repetir o texto de um relato: para os registros da Vercel vai só o código
    const codigo = String((await r.json().catch(() => ({}))).code || '').replace(/[^\w]/g, '').slice(0, 12);
    const e = new Error('erro no banco: ' + r.status + ' ' + codigo); e.status = 502; throw e;
  }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const rpc = (fn, args) => sb('rpc/' + fn, args);

const SEGREDO_LOCAL = crypto.randomBytes(32).toString('hex');   // só para o teste local, sem banco

// ----- operações usadas pelas rotas -----
const banco = {
  async passouLimite(chave, max, segundos) { return !!(await rpc('dce_limite', { p_chave: chave, p_max: max, p_segundos: segundos })); },
  async novaIdeia(id, texto, campus) { await sb('dce_ideias', { id, texto, campus }, { Prefer: 'return=minimal' }); },
  async listar(status) {
    const linhas = await rpc('dce_listar', { p_status: status }) || [];
    return linhas.map(l => ({ id: l.id, texto: l.texto, campus: l.campus, criada: Date.parse(l.criada), curtidas: Number(l.curtidas) }));
  },
  // -1 = ideia não publicada; -2 = esta rede já deu o máximo de curtidas nesta ideia
  async curtir(id, cliente, conexao, curtir, maxRede) {
    return Number(await rpc('dce_curtir', { p_id: id, p_cliente: cliente, p_conexao: conexao, p_curtir: curtir, p_max_rede: maxRede }));
  },
  async moderar(id, acao) { return !!(await rpc('dce_moderar', { p_id: id, p_acao: acao })); },
  async adminEspera(conexao) { return Number(await rpc('dce_admin_espera', { p_conexao: conexao }) || 0); },
  // ouvidoria anônima (supabase/ouvidoria.sql)
  async ouvNova(r) { await sb('dce_ouvidoria', r, { Prefer: 'return=minimal' }); },
  async ouvListar() {
    const l = await rpc('dce_ouv_listar', {}) || [];
    return l.map(o => ({ id: o.id, tipo: o.tipo, texto: o.texto, campus: o.campus, contato: o.contato || '', status: o.status, resposta: o.resposta || '', criada: Date.parse(o.criada), atualizada: Date.parse(o.atualizada) }));
  },
  async ouvAtualizar(id, status, resposta) { return !!(await rpc('dce_ouv_atualizar', { p_id: id, p_status: status, p_resposta: resposta })); },
  async ouvApagar(id) { return !!(await rpc('dce_ouv_apagar', { p_id: id })); },
  async ouvConsultar(protocolo) {
    const l = await rpc('dce_ouv_consultar', { p_protocolo: protocolo }) || [];
    const o = l[0];
    return o ? { tipo: o.tipo, status: o.status, resposta: o.resposta || '', criada: Date.parse(o.criada), atualizada: Date.parse(o.atualizada) } : null;
  },
  // agenda (supabase/agenda.sql)
  async evListar(desde) {
    const l = await rpc('dce_ev_listar', { p_desde: desde }) || [];
    return l.map(e => ({ id: e.id, titulo: e.titulo, data: e.data, inicio: (e.inicio || '').slice(0, 5), fim: (e.fim || '').slice(0, 5), campus: e.campus, local: e.local || '', tipo: e.tipo, descricao: e.descricao || '', link: e.link || '' }));
  },
  async evSalvar(e) {
    await rpc('dce_ev_salvar', { p_id: e.id, p_titulo: e.titulo, p_data: e.data, p_inicio: e.inicio || null, p_fim: e.fim || null, p_campus: e.campus, p_local: e.local, p_tipo: e.tipo, p_descricao: e.descricao, p_link: e.link });
  },
  async evApagar(id) { return !!(await rpc('dce_ev_apagar', { p_id: id })); },
  async adminTentativa(conexao, ok) { return Number(await rpc('dce_admin_tentativa', { p_conexao: conexao, p_ok: ok }) || 0); }
};

// Teste local: o servidor de testes troca o banco por um de memória (ver tools/banco-memoria.js).
if (process.env.DCE_BANCO_MEMORIA) Object.assign(banco, require(process.env.DCE_BANCO_MEMORIA));

// ----- segredos derivados -----
// A chave sai da chave de serviço do banco (que só o servidor conhece), uma para cada uso.
const deriva = uso => crypto.createHmac('sha256', SB_KEY || SEGREDO_LOCAL).update('dce-ufabc:' + uso).digest();
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const igual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

// O IP vira um código com chave secreta: sem ela, nem quem lê o banco consegue voltar ao IP testando todos os endereços.
// O código muda a cada dia e é diferente em cada função do site, então não dá para ligar um relato da ouvidoria
// a uma curtida ou sugestão. Na Vercel, x-forwarded-for é definido pela própria plataforma.
function idConexao(req, uso) {
  let ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim().toLowerCase();
  if (ip.includes(':') && !ip.includes('.')) {               // IPv6: conta a rede (/64), porque cada casa tem bilhões de endereços
    const [ini, fim] = ip.split('::'), p = ini ? ini.split(':') : [], q = fim ? fim.split(':') : [];
    ip = (fim === undefined ? p : [...p, ...Array(Math.max(0, 8 - p.length - q.length)).fill('0'), ...q]).slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':');
  }
  const dia = uso === 'curtir' ? '' : new Date().toISOString().slice(0, 10);   // curtidas precisam do mesmo código todo dia (teto por rede)
  return crypto.createHmac('sha256', deriva('conexao')).update(uso + '|' + dia + '|' + ip).digest('hex').slice(0, 24);
}

function pedidoInvalido() { const e = new Error('pedido inválido'); e.status = 400; return e; }

// Lê o corpo JSON; corpo quebrado vira erro 400 (e não 500)
function corpo(req) {
  let b;
  try { b = req.body; } catch { throw pedidoInvalido(); }      // na Vercel, ler req.body com JSON quebrado lança erro
  // o tamanho é medido aqui também: quem envia em pedaços não declara o content-length
  if (b != null && (typeof b === 'string' ? b : JSON.stringify(b)).length > 20000) throw pedidoInvalido();
  if (b && typeof b === 'object') { if (Array.isArray(b)) throw pedidoInvalido(); return b; }
  if (b == null || b === '') return {};
  try { const o = JSON.parse(b); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch {}
  throw pedidoInvalido();
}

function responde(res, status, dados) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(dados));
}

// Todo POST precisa ser JSON, pequeno e vir do próprio site (barra formulários escondidos em outras páginas)
function soJson(req, res) {
  const h = req.headers, nega = (s, erro) => { responde(res, s, { erro }); return false; };
  if (!/^application\/json\b/i.test(h['content-type'] || '')) return nega(415, 'Pedido inválido');
  if (Number(h['content-length'] || 0) > 20000) return nega(413, 'Pedido muito grande');
  if (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin') return nega(403, 'Pedido de outro site');
  if (h.origin) { let o = ''; try { o = new URL(h.origin).host; } catch {} if (o !== h.host) return nega(403, 'Pedido de outro site'); }
  return true;
}

const MENSAGENS = { 400: 'Pedido inválido', 503: 'A caixa de sugestões ainda não foi ativada.' };
async function protege(res, fn) {
  try { await fn(); }
  catch (e) {
    if (!MENSAGENS[e.status]) console.error(e);
    responde(res, e.status || 500, { erro: MENSAGENS[e.status] || 'Algo deu errado. Tente de novo.' });
  }
}

// ----- sessão do painel -----
// A senha só passa uma vez, na entrada. Depois vale um cookie assinado que o JavaScript da página não consegue ler,
// só viaja por HTTPS e nunca sai em pedidos vindos de outros sites. Trocar a ADMIN_SENHA derruba todas as sessões.
const COOKIE = '__Host-dce', HORAS = 4;
const senhaConfigurada = () => (process.env.ADMIN_SENHA || '').length >= 14;
const caminhoCerto = n => /^\d{16}$/.test(process.env.ADMIN_CAMINHO || '') && typeof n === 'string' && igual(process.env.ADMIN_CAMINHO, n);
const assina = t => crypto.createHmac('sha256', Buffer.concat([deriva('sessao'), sha(process.env.ADMIN_SENHA || '')])).update(t).digest('base64url');
function abreSessao(res) {
  const t = (Date.now() + HORAS * 36e5) + '.' + crypto.randomBytes(12).toString('base64url');
  res.setHeader('Set-Cookie', `${COOKIE}=${t}.${assina(t)}; Path=/; Max-Age=${HORAS * 3600}; HttpOnly; Secure; SameSite=Strict`);
}
function fechaSessao(res) { res.setHeader('Set-Cookie', COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'); }
// O painel se identifica com o cabeçalho x-painel; sem ele, a rota responde como pública.
const pedeGestao = req => req.headers['x-painel'] === '1';
// Devolve true com sessão válida; senão responde 401 e devolve false.
function exigeSessao(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex');
  const c = String(req.headers.cookie || '').split(/;\s*/).find(x => x.startsWith(COOKIE + '='));
  const [ate, aleatorio, marca, sobra] = (c || '').slice(COOKIE.length + 1).split('.');
  const ok = senhaConfigurada() && pedeGestao(req) && /^\d{13}$/.test(ate || '') && aleatorio && marca && sobra === undefined
    && igual(assina(ate + '.' + aleatorio), marca) && Number(ate) > Date.now();
  if (!ok) { responde(res, 401, { erro: 'Entre de novo no painel.' }); return false; }
  return true;
}

const CAMPI = { ambos: 'Os dois campi', sa: 'Santo André', sbc: 'São Bernardo' };

const campusValido = c => typeof c === 'string' && Object.hasOwn(CAMPI, c) ? c : 'ambos';

module.exports = { banco, idConexao, corpo, responde, protege, soJson, igual, caminhoCerto, senhaConfigurada, abreSessao, fechaSessao, pedeGestao, exigeSessao, campusValido };
