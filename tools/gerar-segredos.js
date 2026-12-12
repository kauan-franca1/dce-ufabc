// Sorteia o endereço secreto e a senha do painel, e mostra só na sua tela. Nada é salvo em arquivo.
// Uso: node tools/gerar-segredos.js   → copie cada valor para as variáveis da Vercel e para um gerenciador de senhas.
const c = require('crypto'), A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const numero = String(c.randomInt(1, 10)) + Array.from({ length: 15 }, () => c.randomInt(10)).join('');
console.log('ADMIN_CAMINHO = ' + numero + '   (o painel abre em https://SEU-SITE/' + numero + ')');
console.log('ADMIN_SENHA   = ' + Array.from({ length: 24 }, () => A[c.randomInt(A.length)]).join(''));
