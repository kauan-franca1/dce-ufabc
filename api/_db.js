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
  if (!r.ok) { const e = new Error('erro no banco: ' + r.status + ' ' + (await r.text()).slice(0, 200)); e.status = 502; throw e; }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const rpc = (fn, args) => sb('rpc/' + fn, args);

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
  async adminTentativa(conexao, ok) { return Number(await rpc('dce_admin_tentativa', { p_conexao: conexao, p_ok: ok }) || 0); }
};

// Teste local: o servidor de testes troca o banco por um de memória (ver tools/banco-memoria.js).
if (process.env.DCE_BANCO_MEMORIA) Object.assign(banco, require(process.env.DCE_BANCO_MEMORIA));

// IP vira um código irreversível: serve para limitar abuso sem guardar o IP de ninguém.
// Na Vercel, x-forwarded-for é definido pela própria plataforma (o valor enviado pelo visitante é descartado).
function idConexao(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  return crypto.createHash('sha256').update('dce-ufabc:' + ip).digest('hex').slice(0, 24);
}

function pedidoInvalido() { const e = new Error('pedido inválido'); e.status = 400; return e; }

// Lê o corpo JSON; corpo quebrado vira erro 400 (e não 500)
function corpo(req) {
  let b;
  try { b = req.body; } catch { throw pedidoInvalido(); }      // na Vercel, ler req.body com JSON quebrado lança erro
  if (b && typeof b === 'object') return b;
  if (b == null || b === '') return {};
  try { const o = JSON.parse(b); if (o && typeof o === 'object') return o; } catch {}
  throw pedidoInvalido();
}

function responde(res, status, dados) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(dados));
}

const MENSAGENS = { 400: 'Pedido inválido', 503: 'A caixa de sugestões ainda não foi ativada.' };
async function protege(res, fn) {
  try { await fn(); }
  catch (e) {
    if (!MENSAGENS[e.status]) console.error(e);
    responde(res, e.status || 500, { erro: MENSAGENS[e.status] || 'Algo deu errado. Tente de novo.' });
  }
}

// Confere a senha do painel (ADMIN_SENHA), com espera progressiva contra adivinhação.
// Devolve true, ou já responde o erro e devolve false.
async function exigeSenha(req, res) {
  const dada = String(req.headers['x-senha'] || '');
  if (!dada) { responde(res, 401, { erro: 'Senha necessária' }); return false; }
  const conexao = idConexao(req);
  const espera = await banco.adminEspera(conexao);
  if (espera > 0) { res.setHeader('Retry-After', String(espera)); responde(res, 429, { erro: 'Muitas tentativas. Espere ' + espera + ' segundos.' }); return false; }
  const certa = process.env.ADMIN_SENHA || '';
  const h = s => crypto.createHash('sha256').update(s).digest();
  const ok = !!certa && crypto.timingSafeEqual(h(certa), h(dada));
  await banco.adminTentativa(conexao, ok);
  if (!ok) { responde(res, 401, { erro: 'Senha incorreta' }); return false; }
  return true;
}

const CAMPI = { ambos: 'Os dois campi', sa: 'Santo André', sbc: 'São Bernardo' };

module.exports = { banco, idConexao, corpo, responde, protege, exigeSenha, CAMPI };
