# Site do DCE UFABC

Site do Diretório Central dos Estudantes da UFABC: apresentação do DCE, representação, serviços, passo a passo da carteirinha (DNE), caixa de sugestões pública e ouvidoria anônima. Tem também um painel da gestão (`/admin.html`) para aprovar sugestões e responder relatos.

## Como o projeto é organizado

| Arquivo | Para que serve |
| --- | --- |
| `src.html` | O site em si (HTML, CSS e JS). **Edite aqui.** |
| `build.js` | Gera o `index.html` embutindo as imagens de `assets/`. Rode `node build.js` depois de editar. |
| `index.html` | O site pronto, gerado pelo `build.js`. Não edite à mão. |
| `admin.html` | Painel da gestão (sugestões e ouvidoria). Pede a senha do painel. |
| `api/` | Funções da Vercel: `ideias` e `curtir` (sugestões), `admin` (moderação) e `ouvidoria` (relatos anônimos). |
| `supabase/` | SQL do banco: `schema.sql` (sugestões) e `ouvidoria.sql` (relatos). |
| `entrada.mp4` | Vídeo da abertura. Para trocar, substitua o arquivo com o mesmo nome. |
| `assets/` | Logo, ícone e capa do vídeo. |
| `tools/` | Servidor de teste local com banco de mentira. |

## Ver no computador

Precisa do Node 18 ou mais novo.

```
node build.js
node tools/srv.js
```

Abra `http://localhost:5190`. O servidor local usa um banco de memória (some quando você fecha) e cria uma senha de teste em `tools/.senha-teste`, que não vai para o GitHub.

## Publicar na Vercel

1. Importe este repositório na Vercel.
2. No Supabase, abra o **SQL Editor** e rode `supabase/schema.sql` e depois `supabase/ouvidoria.sql`. Pode ser o mesmo projeto Supabase da Chapa 2: as tabelas deste site começam com `dce_`.
3. Em **Settings → Environment Variables** do projeto na Vercel, crie:
   - `SUPABASE_URL`: a URL do projeto Supabase
   - `SUPABASE_SERVICE_ROLE_KEY`: a chave *service role* do Supabase (nunca coloque essa chave no código)
   - `ADMIN_SENHA`: a senha do painel da gestão
4. Faça um novo deploy.

## Privacidade da ouvidoria

Os relatos não guardam nome, e-mail nem IP. A conexão vira um código irreversível usado só para limitar abuso. Só quem tem a senha do painel lê os relatos. Quem relata recebe um protocolo para acompanhar o andamento.

## Antes de divulgar

- Confira os endereços dos campi no final da página.
- O vídeo da abertura tem tema de Natal: troque `entrada.mp4` depois das festas.
- Os valores da carteirinha (DNE) foram conferidos em dezembro de 2026 em documentodoestudante.com.br.
