// Entrada da gestão no painel
// POST /api/entrar { senha, caminho }  → confere a senha e o endereço secreto e abre a sessão (cookie HttpOnly)
// POST /api/entrar { acao: 'sair' }    → fecha a sessão deste navegador
// Contra adivinhação: no máximo 10 tentativas por minuto por conexão e, depois de 5 erros, espera progressiva (15 s até 5 min).
const { banco, idConexao, corpo, responde, protege, soJson, igual, caminhoCerto, senhaConfigurada, abreSessao, fechaSessao } = require('./_db');

module.exports = (req, res) => protege(res, async () => {
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return responde(res, 405, { erro: 'Método não permitido' }); }
  if (!soJson(req, res)) return;
  const b = corpo(req);
  if (b.acao === 'sair') { fechaSessao(res); return responde(res, 200, { ok: true }); }

  // quem não conhece o endereço do painel recebe a mesma resposta de uma página que não existe
  if (!caminhoCerto(b.caminho)) return responde(res, 404, { erro: 'Não encontrado' });
  if (!senhaConfigurada()) return responde(res, 503, { erro: 'O painel ainda não foi ativado: a ADMIN_SENHA precisa ter pelo menos 14 caracteres.' });
  const senha = typeof b.senha === 'string' ? b.senha.slice(0, 200) : '';
  if (!senha) return responde(res, 400, { erro: 'Digite a senha.' });

  const conexao = idConexao(req, 'admin');
  const espera = await banco.adminEspera(conexao);
  if (espera > 0) { res.setHeader('Retry-After', String(espera)); return responde(res, 429, { erro: 'Muitas tentativas. Espere ' + espera + ' segundos.' }); }
  if (await banco.passouLimite('admin-rajada:' + conexao, 10, 60)) { res.setHeader('Retry-After', '60'); return responde(res, 429, { erro: 'Muitas tentativas. Espere 60 segundos.' }); }
  const ok = igual(process.env.ADMIN_SENHA, senha);
  await banco.adminTentativa(conexao, ok);
  if (!ok) return responde(res, 401, { erro: 'Senha incorreta' });
  abreSessao(res);
  responde(res, 200, { ok: true });
});
