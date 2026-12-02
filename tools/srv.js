// Servidor de teste local: site + API com banco de memória + senha de teste (tools/.senha-teste)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const RAIZ=path.join(__dirname,'..');
const arqSenha=path.join(__dirname,'.senha-teste');
if(!fs.existsSync(arqSenha))fs.writeFileSync(arqSenha,'teste-'+crypto.randomBytes(6).toString('hex'));
process.env.DCE_BANCO_MEMORIA=path.join(__dirname,'banco-memoria.js');
process.env.ADMIN_SENHA=fs.readFileSync(arqSenha,'utf8').trim();
const CAB=JSON.parse(fs.readFileSync(path.join(RAIZ,'vercel.json'),'utf8')).headers[0].headers.map(h=>[h.key,h.value.replace("frame-ancestors 'none'","frame-ancestors 'self'").replace(/^DENY$/,'SAMEORIGIN').replace('; upgrade-insecure-requests','')]);
const ROTAS={'/api/ideias':'ideias','/api/curtir':'curtir','/api/admin':'admin','/api/ouvidoria':'ouvidoria'};
const TIPOS={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.js':'text/javascript','.mp4':'video/mp4','.webm':'video/webm'};
http.createServer((q,r)=>{
  const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/teste/reset'){require('./banco-memoria.js')._reset();return r.end('ok')}
  if(u==='/teste/exemplos'){require('./banco-memoria.js')._exemplos([['ex1aaaa','Mais horários de fretado à noite saindo de São Bernardo','sbc',9,1],['ex2bbbb','Micro-ondas funcionando no RU de Santo André','sa',6,2],['ex3cccc','Assembleia geral no começo do quadrimestre, com transmissão online','ambos',3,4]]);return r.end('ok')}
  if(ROTAS[u]){let b='';q.on('data',d=>b+=d);q.on('end',()=>{q.body=b;const f=path.join(RAIZ,'api',ROTAS[u]+'.js');delete require.cache[require.resolve(f)];require(f)(q,r)});return}
  if(q.method==='POST'&&u==='/salvar'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const{name,data}=JSON.parse(b);fs.writeFileSync(path.join(RAIZ,'assets',path.basename(name)),Buffer.from(data.split(',')[1],'base64'));r.end('ok')});return}
  const f=path.join(RAIZ,u==='/'?'index.html':u.slice(1));
  if(!f.startsWith(RAIZ)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}
  CAB.forEach(([k,v])=>r.setHeader(k,v));r.setHeader('Content-Type',TIPOS[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);
}).listen(5190,()=>console.log('DCE em http://localhost:5190'));
