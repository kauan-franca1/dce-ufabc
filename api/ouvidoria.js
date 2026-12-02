// Ouvidoria interna anônima do DCE
// POST /api/ouvidoria { tipo, texto, campus, contato? }   → registra o relato e devolve um protocolo
// GET  /api/ouvidoria?protocolo=XXXXX-XXXXX                → andamento do relato (status e resposta da gestão)
// Painel da gestão (cabeçalho x-senha):
// GET  /api/ouvidoria                                      → todos os relatos
// POST /api/ouvidoria { acao: 'atualizar', id, status, resposta } | { acao: 'apagar', id }
// Anonimato: não guardamos nome, e-mail nem IP. A conexão vira um código irreversível usado só para limitar abuso.
const crypto = require('crypto');
const { banco, idConexao, corpo, responde, protege, exigeSenha, CAMPI } = require('./_db');
const TIPOS = ['dificuldade', 'denuncia', 'outro'], STATUS = ['recebida', 'analise', 'resolvida'];
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 símbolos, sem os que se confundem (0/O, 1/I)
const novoProtocolo = () => { const s = Array.from(crypto.randomBytes(10), b => ALFA[b % 32]).join(''); return s.slice(0, 5) + '-' + s.slice(5); };
const limpa = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n);

module.exports = (req, res) => protege(res, async () => {
  res.setHeader('X-Robots-Tag', 'noindex');

  // ----- painel da gestão -----
  if (req.headers['x-senha']) {
    if (!(await exigeSenha(req, res))) return;
    if (req.method === 'GET') return responde(res, 200, { relatos: await banco.ouvListar() });
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return responde(res, 405, { erro: 'Método não permitido' }); }
    const b = corpo(req), id = String(b.id || '');
    if (!/^[a-z0-9]{6,24}$/.test(id)) return responde(res, 400, { erro: 'Pedido inválido' });
    if (b.acao === 'apagar') return (await banco.ouvApagar(id)) ? responde(res, 200, { ok: true }) : responde(res, 404, { erro: 'Relato não encontrado' });
    if (b.acao === 'atualizar') {
      if (!STATUS.includes(b.status)) return responde(res, 400, { erro: 'Status inválido' });
      const ok = await banco.ouvAtualizar(id, b.status, limpa(b.resposta, 1000));
      return ok ? responde(res, 200, { ok: true }) : responde(res, 404, { erro: 'Relato não encontrado' });
    }
    return responde(res, 400, { erro: 'Ação inválida' });
  }

  // ----- público -----
  const conexao = idConexao(req);
  if (req.method === 'GET') {
    const p = String(new URL(req.url, 'http://x').searchParams.get('protocolo') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (p.length !== 10) return responde(res, 400, { erro: 'Protocolo inválido. Confira as 10 letras e números.' });
    if (await banco.passouLimite('ouv-consulta:' + conexao, 30, 3600)) return responde(res, 429, { erro: 'Muitas consultas agora. Tente mais tarde.' });
    const r = await banco.ouvConsultar(p.slice(0, 5) + '-' + p.slice(5));
    return r ? responde(res, 200, r) : responde(res, 404, { erro: 'Não encontramos esse protocolo.' });
  }
  if (req.method === 'POST') {
    const b = corpo(req);
    if (b.site) return responde(res, 201, { protocolo: novoProtocolo() });       // campo-isca contra robôs
    const tipo = TIPOS.includes(b.tipo) ? b.tipo : 'outro';
    const texto = limpa(b.texto, 2001), contato = limpa(b.contato, 121);
    if (texto.length < 10) return responde(res, 400, { erro: 'Conte um pouco mais (mínimo de 10 letras).' });
    if (texto.length > 2000) return responde(res, 400, { erro: 'Relato muito longo (máximo de 2000 letras).' });
    if (contato.length > 120) return responde(res, 400, { erro: 'Contato muito longo (máximo de 120 letras).' });
    if (await banco.passouLimite('ouv:' + conexao, 30, 3600)) return responde(res, 429, { erro: 'Você já enviou vários relatos agora. Tente de novo mais tarde.' });
    const protocolo = novoProtocolo(), id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex').slice(0, 5);
    await banco.ouvNova({ id, protocolo, tipo, texto, campus: CAMPI[b.campus] ? b.campus : 'ambos', contato: contato || null });
    return responde(res, 201, { protocolo });
  }
  res.setHeader('Allow', 'GET, POST');
  responde(res, 405, { erro: 'Método não permitido' });
});
