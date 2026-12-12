// Gera index.html a partir de src.html, embutindo as imagens de assets/ (site em um arquivo só)
const fs=require('fs'),path=require('path');process.chdir(__dirname);
const m={logo:'site/logo-creme.png',logoroxo:'site/logo-roxo.png',icone:'icone.png'};
let h=fs.readFileSync('src.html','utf8');
for(const[k,f]of Object.entries(m)){const t=f.endsWith('.png')?'image/png':f.endsWith('.webp')?'image/webp':'image/jpeg';h=h.split('{{'+k+'}}').join('data:'+t+';base64,'+fs.readFileSync(path.join('assets',f)).toString('base64'))}
fs.writeFileSync('index.html',h);console.log((h.length/1024|0)+'KB');

// painel da gestão: vai dentro da função api/painel.js, que só o entrega no endereço secreto
const p=fs.readFileSync('painel.html','utf8');
fs.writeFileSync('api/_painel.js','// Gerado pelo build.js a partir de painel.html. Não edite à mão.\nmodule.exports = '+JSON.stringify(p)+';\n');

// CSP: em vez de liberar qualquer script na página, libera só os que existem agora (pelo hash)
const hashes=[...new Set([h,p].flatMap(x=>[...x.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+require('crypto').createHash('sha256').update(m[1]).digest('base64')+"'")))];
const v=fs.readFileSync('vercel.json','utf8');
fs.writeFileSync('vercel.json',v.replace(/script-src [^;]*;/,"script-src "+hashes.join(' ')+";"));console.log(hashes.length+' scripts na CSP');
