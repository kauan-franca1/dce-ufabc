// Gera index.html a partir de src.html, embutindo as imagens de assets/ (site em um arquivo só)
const fs=require('fs'),path=require('path');process.chdir(__dirname);
const m={logo:'dce-logo.png',logoroxo:'dce-logo-roxo.png',icone:'icone.png',poster:'entrada-poster.jpg'};
let h=fs.readFileSync('src.html','utf8');
for(const[k,f]of Object.entries(m)){const t=f.endsWith('.png')?'image/png':f.endsWith('.webp')?'image/webp':'image/jpeg';h=h.split('{{'+k+'}}').join('data:'+t+';base64,'+fs.readFileSync(path.join('assets',f)).toString('base64'))}
fs.writeFileSync('index.html',h);console.log((h.length/1024|0)+'KB');
