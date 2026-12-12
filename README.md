# Site do DCE UFABC

Site do Diretório Central dos Estudantes da UFABC: apresentação do DCE, representação, serviços, passo a passo da carteirinha (DNE), agenda de eventos, caixa de sugestões pública e ouvidoria anônima. Tem também um painel da gestão (num endereço secreto de 16 números) para aprovar sugestões, responder relatos e montar a agenda.

O visual segue o guia de identidade em três cores (ameixa `#211827`, lilás `#BEA5FC` e creme `#F6F0E5`), com as fontes Unbounded, Open Sans e Cormorant Garamond servidas pelo próprio site.

## Como o projeto é organizado

| Arquivo | Para que serve |
| --- | --- |
| `src.html` | O site em si (HTML, CSS e JS). **Edite aqui.** |
| `build.js` | Gera o `index.html` embutindo as imagens de `assets/`. Rode `node build.js` depois de editar. |
| `index.html` | O site pronto, gerado pelo `build.js`. Não edite à mão. |
| `painel.html` | Painel da gestão (sugestões, ouvidoria e agenda). **Edite aqui** e rode `node build.js`, que o coloca dentro de `api/_painel.js`. |
| `vercel.json` | Cabeçalhos de segurança e o caminho do painel. O `build.js` atualiza nele a lista de scripts permitidos (CSP): rode-o depois de qualquer mudança, senão o script novo é bloqueado. |
| `.vercelignore` | O que não vai para a Vercel (código-fonte, SQL, documentos). |
| `api/` | Funções da Vercel: `ideias` e `curtir` (sugestões), `entrar` (login), `painel` (entrega o painel), `admin` (moderação), `ouvidoria` (relatos anônimos) e `eventos` (agenda). |
| `supabase/` | SQL do banco: `schema.sql` (sugestões), `ouvidoria.sql` (relatos) e `agenda.sql` (eventos). |
| `eventos.json` | Agenda usada quando o site roda sem servidor (GitHub Pages). Na Vercel a agenda vem do banco. |
| `entrada.mp4` | Vídeo antigo da abertura. A capa de Natal não usa mais; está guardado aqui. |
| `tools/gerar-natal.js` | Gera as imagens da capa de Natal (lobo com gorro e cachecol, prédio de papel) a partir de `assets/marca/`. |
| `mapa.json` | Prédios, pontos e rotas do mapa 3D dos campi. O site lê este arquivo quando a pessoa chega perto do mapa. |
| `tools/gerar-mapa.mjs` | Gera o `mapa.json` e o chão do mapa (`assets/site/chao-*.webp`) a partir dos PDFs oficiais em https://www.ufabc.edu.br/a-ufabc/campi. Se a UFABC mudar um prédio ou uma portaria, ajuste a lista no começo do arquivo e rode de novo. As notas sobre portarias ficam em `NOTAS`, no `src.html`. |
| `assets/` | Ícone, capa do vídeo e fontes (`assets/fontes/`). Em `assets/site/` ficam as texturas de papel, os lobos e as versões do logo. |
| `tools/` | Servidor de teste local com banco de mentira e `gerar-imagens.html`, que refaz as imagens de `assets/site/` e o `og.jpg` (abra pelo servidor local; ele precisa das referências em `_ref/`, que não vão para o GitHub). |

## Ver no computador

Precisa do Node 18 ou mais novo.

```
node build.js
node tools/srv.js
```

Abra `http://localhost:5190`. O servidor local usa um banco de memória (some quando você fecha) e cria uma senha de teste em `tools/.senha-teste`, que não vai para o GitHub. O painel de teste abre em `http://localhost:5190/1234567890123456`.

Para ver a agenda com eventos de exemplo (datas relativas a hoje), abra `http://localhost:5190/teste/eventos` e recarregue o site. Esses eventos só existem no teste local.

## Publicar na Vercel

1. Importe este repositório na Vercel.
2. No Supabase, abra o **SQL Editor** e rode, nesta ordem, `supabase/schema.sql`, `supabase/ouvidoria.sql`, `supabase/agenda.sql` e `supabase/sugestoes-chapa.sql` (as sugestões que já eram públicas no site da Chapa 2). **Use um projeto Supabase só do DCE**, separado do da Chapa 2: a chave de serviço abre o projeto inteiro, e os relatos da ouvidoria não podem ficar ao alcance de outro site.
3. No seu computador, rode `node tools/gerar-segredos.js`. Ele sorteia o endereço e a senha do painel e mostra só na sua tela.
4. Em **Settings → Environment Variables** do projeto na Vercel, crie:
   - `SUPABASE_URL`: a URL do projeto Supabase
   - `SUPABASE_SERVICE_ROLE_KEY`: a chave *service role* do Supabase (nunca coloque essa chave no código)
   - `ADMIN_CAMINHO`: os 16 números do endereço do painel (`https://SEU-SITE/<números>`)
   - `ADMIN_SENHA`: a senha do painel, com pelo menos 14 caracteres (com menos, o painel não abre)

   Marque as variáveis como **Sensitive** e só para **Production**.
5. Faça um novo deploy.

## Segurança do painel

- O endereço secreto é uma camada a mais; quem protege de verdade é a senha. Não coloque nenhum dos dois no código, no GitHub ou em grupos.
- A senha passa uma vez só, na entrada. Depois vale uma sessão de 4 horas. Em computador compartilhado, clique em **Sair**.
- **Saiu alguém da gestão?** Troque `ADMIN_SENHA` e `ADMIN_CAMINHO` na Vercel e faça um novo deploy: todas as sessões abertas caem.

## Privacidade da ouvidoria

Os relatos não guardam nome, e-mail nem IP. A conexão vira um código feito com uma chave secreta, que muda a cada dia e serve só para limitar abuso; não dá para ligar um relato a uma curtida ou sugestão. O protocolo nunca aparece no endereço da página nem no painel. Só quem tem a senha do painel lê os relatos. Quem relata recebe um protocolo para acompanhar o andamento.

## Antes de divulgar

- Confira os endereços dos campi no final da página.
- A capa tem tema de Natal (neve, gorro, pinheiros e o "Boas festas!"). Fica no bloco "1 abertura" e no script "capa de Natal" do `src.html`: troque depois das festas.
- Os valores da carteirinha (DNE) foram conferidos em dezembro de 2026 em documentodoestudante.com.br.
