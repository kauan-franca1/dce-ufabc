// Agenda do DCE
// GET  /api/eventos                                   → eventos do último ano em diante (público)
// Painel da gestão (sessão aberta em /api/entrar):
// GET  /api/eventos                                   → todos os eventos
// POST /api/eventos { acao: 'salvar', evento }        → cria (sem id) ou atualiza (com id)
// POST /api/eventos { acao: 'apagar', id }
const crypto = require('crypto');
const { banco, corpo, responde, protege, soJson, pedeGestao, exigeSessao } = require('./_db');
const TIPOS = ['assembleia', 'cultura', 'acolhimento', 'prazo', 'outro'], CAMPI = ['sa', 'sbc', 'ambos', 'online'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^[a-z0-9]{6,24}$/;
const limpa = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

function dataValida(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2020 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function valida(e) {
  if (!e || typeof e !== 'object') return { erro: 'Pedido inválido' };
  const ev = {
    titulo: limpa(e.titulo, 91), data: String(e.data || ''), inicio: String(e.inicio || ''), fim: String(e.fim || ''),
    campus: e.campus, local: limpa(e.local, 121), tipo: e.tipo, descricao: limpa(e.descricao, 301), link: limpa(e.link, 301)
  };
  if (ev.titulo.length < 3) return { erro: 'Escreva um título com pelo menos 3 letras.' };
  if (ev.titulo.length > 90) return { erro: 'Título muito longo (máximo de 90 letras).' };
  if (!dataValida(ev.data)) return { erro: 'Data inválida.' };
  if (ev.inicio && !HORA.test(ev.inicio)) return { erro: 'Horário de início inválido.' };
  if (ev.fim && !HORA.test(ev.fim)) return { erro: 'Horário de fim inválido.' };
  if (ev.fim && !ev.inicio) return { erro: 'Coloque o horário de início antes do fim.' };
  if (!CAMPI.includes(ev.campus)) return { erro: 'Escolha o campus.' };
  if (!TIPOS.includes(ev.tipo)) return { erro: 'Escolha o tipo do evento.' };
  if (ev.local.length > 120) return { erro: 'Local muito longo (máximo de 120 letras).' };
  if (ev.descricao.length > 300) return { erro: 'Descrição muito longa (máximo de 300 letras).' };
  if (ev.link) {
    let u; try { u = new URL(ev.link); } catch { return { erro: 'Link inválido. Use o endereço completo, com https://' }; }
    if (!['https:', 'http:'].includes(u.protocol) || u.href.length > 300) return { erro: 'Link inválido. Use o endereço completo, com https://' };
    ev.link = u.href;
  }
  return { ev };
}

module.exports = (req, res) => protege(res, async () => {
  // ----- painel da gestão -----
  if (pedeGestao(req)) {
    if (!exigeSessao(req, res)) return;
    if (req.method === 'GET') return responde(res, 200, { eventos: await banco.evListar(null) });
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return responde(res, 405, { erro: 'Método não permitido' }); }
    if (!soJson(req, res)) return;
    const b = corpo(req);
    if (b.acao === 'apagar') {
      const id = String(b.id || '');
      if (!ID.test(id)) return responde(res, 400, { erro: 'Pedido inválido' });
      return (await banco.evApagar(id)) ? responde(res, 200, { ok: true }) : responde(res, 404, { erro: 'Evento não encontrado' });
    }
    if (b.acao === 'salvar') {
      const { ev, erro } = valida(b.evento);
      if (erro) return responde(res, 400, { erro });
      let id = String(b.evento.id || '');
      if (id && !ID.test(id)) return responde(res, 400, { erro: 'Pedido inválido' });
      if (!id) id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex').slice(0, 5);
      await banco.evSalvar({ id, ...ev });
      return responde(res, 200, { ok: true, id });
    }
    return responde(res, 400, { erro: 'Ação inválida' });
  }

  // ----- público -----
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return responde(res, 405, { erro: 'Método não permitido' }); }
  const desde = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
  responde(res, 200, { eventos: await banco.evListar(desde) });
});
