// Servidor de teste local: site + API com banco de memória + senha de teste (tools/.senha-teste)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const RAIZ=path.join(__dirname,'..');
const arqSenha=path.join(__dirname,'.senha-teste');
if(!fs.existsSync(arqSenha))fs.writeFileSync(arqSenha,'teste-'+crypto.randomBytes(6).toString('hex'));
process.env.DCE_BANCO_MEMORIA=path.join(__dirname,'banco-memoria.js');
process.env.ADMIN_SENHA=fs.readFileSync(arqSenha,'utf8').trim();
process.env.ADMIN_CAMINHO='1234567890123456';   // endereço do painel só neste teste: http://localhost:5190/1234567890123456
const CAB=()=>JSON.parse(fs.readFileSync(path.join(RAIZ,'vercel.json'),'utf8')).headers[0].headers.map(h=>[h.key,h.value.replace("frame-ancestors 'none'","frame-ancestors 'self'").replace(/^DENY$/,'SAMEORIGIN').replace('; upgrade-insecure-requests','')]);
const ROTAS={'/api/ideias':'ideias','/api/curtir':'curtir','/api/admin':'admin','/api/ouvidoria':'ouvidoria','/api/eventos':'eventos','/api/entrar':'entrar','/api/painel':'painel'};
const TIPOS={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.js':'text/javascript','.mjs':'text/javascript','.mp4':'video/mp4','.webm':'video/webm','.pdf':'application/pdf','.woff2':'font/woff2','.svg':'image/svg+xml','.css':'text/css','.json':'application/json'};
http.createServer((q,r)=>{
  const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/teste/reset'){require('./banco-memoria.js')._reset();return r.end('ok')}
  if(u==='/teste/exemplos'){require('./banco-memoria.js')._exemplos([['ex1aaaa','Mais horários de fretado à noite saindo de São Bernardo','sbc',9,1],['ex2bbbb','Micro-ondas funcionando no RU de Santo André','sa',6,2],['ex3cccc','Assembleia geral no começo do quadrimestre, com transmissão online','ambos',3,4]]);return r.end('ok')}
  if(u==='/teste/eventos'){const d=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10),x='Exemplo do teste local.';require('./banco-memoria.js')._eventos([
    {id:'evex01aa',titulo:'Recepção de ingressantes',data:d(-9),inicio:'10:00',fim:'12:00',campus:'ambos',local:'',tipo:'acolhimento',descricao:x,link:''},
    {id:'evex02bb',titulo:'Assembleia geral',data:d(-2),inicio:'18:00',fim:'21:00',campus:'sa',local:'Auditório',tipo:'assembleia',descricao:x,link:''},
    {id:'evex03cc',titulo:'Sarau aberto',data:d(5),inicio:'18:00',fim:'21:00',campus:'sa',local:'',tipo:'cultura',descricao:'Microfone aberto para música, poesia e o que você quiser mostrar. '+x,link:''},
    {id:'evex04dd',titulo:'Prazo dos auxílios',data:d(10),inicio:'',fim:'',campus:'ambos',local:'',tipo:'prazo',descricao:x,link:''},
    {id:'evex05ee',titulo:'Plenária em SBC',data:d(14),inicio:'18:30',fim:'20:30',campus:'sbc',local:'',tipo:'assembleia',descricao:x,link:''},
    {id:'evex06ff',titulo:'Torneio de futsal',data:d(14),inicio:'14:00',fim:'',campus:'sbc',local:'',tipo:'cultura',descricao:x,link:''},
    {id:'evex07gg',titulo:'Roda de conversa',data:d(20),inicio:'19:00',fim:'20:00',campus:'online',local:'',tipo:'outro',descricao:x,link:'https://example.org/'},
    {id:'evex08hh',titulo:'Semana de boas-vindas',data:d(40),inicio:'09:00',fim:'17:00',campus:'ambos',local:'',tipo:'acolhimento',descricao:x,link:''}]);return r.end('ok')}
  CAB().forEach(([k,v])=>r.setHeader(k,v));
  if(/^\/\d{16}$/.test(u)){q.url='/api/painel?n='+u.slice(1);const f=path.join(RAIZ,'api/painel.js');delete require.cache[require.resolve(path.join(RAIZ,'api/_painel.js'))];delete require.cache[require.resolve(f)];return require(f)(q,r)}
  if(ROTAS[u]){let b='';q.on('data',d=>b+=d);q.on('end',()=>{q.body=b;const f=path.join(RAIZ,'api',ROTAS[u]+'.js');delete require.cache[require.resolve(f)];require(f)(q,r)});return}
  if(q.method==='POST'&&u==='/salvar'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const{name,data}=JSON.parse(b);const n=String(name);if(!/^(site\/)?[\w-]+\.(png|jpe?g|webp)$/i.test(n)){r.statusCode=400;return r.end()}fs.writeFileSync(n==='og.jpg'?path.join(RAIZ,'og.jpg'):path.join(RAIZ,'assets',n),Buffer.from(data.split(',')[1],'base64'));r.end('ok')});return}
  const f=path.join(RAIZ,u==='/'?'index.html':u.slice(1));
  if(!f.startsWith(RAIZ+path.sep)||/[\\/]\./.test(u)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}
  r.setHeader('Content-Type',TIPOS[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);
}).listen(5190,'127.0.0.1',()=>console.log('DCE em http://localhost:5190'));
