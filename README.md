# NORDZ — Frontend (loja + ADM)

Loja de roupas streetwear **Coleção Ártica 01** em duas versões (mesma
loja, mesmo visual) + painel de administração separado.

```
frontend/
  index.html        a loja em arquivo único (HTML + CSS + JS moderno)
  admin/
    admin.html      painel ADM: produtos, estoque, pedidos, cupons, upload
  react/            a mesma loja em React (Vite) — componentes e hooks
```

## Como rodar

**Loja HTML:** abra a pasta no VS Code, botão direito em `index.html` →
**Open with Live Server**. Permita pop-ups (produto abre em nova aba; se
bloquear, abre modal na mesma página).

**Loja React:**

```bash
cd react
npm install
npm run dev
```

**ADM:** abra `admin/admin.html` pelo Live Server. Chave de
desenvolvimento: `nordz-admin`.

**Backend:** pra loja mostrar os produtos do ADM, os pedidos caírem no
painel e o estoque/cupons valerem, rode o backend antes
(`cd ../backend && npm install && npm start`, porta 3333). Sem ele, a
loja funciona em **modo demonstração** com dados locais e checkout
simulado — nada quebra.

## Configuração

A constante **`URL_BACKEND`** no topo do código aponta pro backend
(padrão `http://localhost:3333`):

- Loja HTML: topo do `<script>` em `index.html`
- React: `react/src/data/produtos.js`
- ADM: topo do `<script>` em `admin/admin.html`

Depois de publicar o backend (Render/Railway), troque pela URL pública,
ex.: `https://nordz-backend.onrender.com`.

## Publicar (depois, GitHub Pages)

1. Suba esta pasta `frontend/` num repositório GitHub.
2. Settings → Pages → publicar da branch principal (raiz): a loja abre
   direto (`index.html`) e o ADM fica em `/admin/admin.html`.
3. A versão React: `cd react && npm run build` e publique a pasta `dist/`
   (ou use o GitHub Actions pra buildar a cada push).
4. Lembre de apontar `URL_BACKEND` pra URL pública do backend — GitHub
   Pages só serve arquivos, não roda o servidor Node.

Pagamento é **simulado** (Pix/cartão/boleto de mentirinha, com
parcelamento 1x–10x sem juros). Comentários em português no código todo.
