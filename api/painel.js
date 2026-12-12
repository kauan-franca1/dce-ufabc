// Entrega a página do painel só no endereço secreto (variável ADMIN_CAMINHO, 16 números).
// O vercel.json manda /<16 números> para cá; qualquer número errado recebe um 404 comum.
const { caminhoCerto } = require('./_db');
const pagina = require('./_painel');

module.exports = (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  const n = new URL(req.url, 'http://x').searchParams.get('n') || req.query?.n;
  const certo = (req.method === 'GET' || req.method === 'HEAD') && caminhoCerto(n);
  res.statusCode = certo ? 200 : 404;
  res.setHeader('Content-Type', certo ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8');
  res.end(req.method === 'HEAD' ? '' : certo ? pagina : 'Página não encontrada');
};
