# NORDZ — Loja de Roupas Streetwear

Loja virtual de roupas streetwear com identidade visual ártica (tons de azul-gelo), desenvolvida como projeto de estudo e portfólio. A loja funciona em duas versões com o mesmo visual — HTML/CSS/JavaScript puro em arquivo único e React — com painel de administração separado e backend próprio em Node.js.

**Loja no ar:** https://guuholiveira2202-png.github.io/nordz-store/

> ⚠️ Projeto de estudo/portfólio. O checkout é **simulado** (Pix, cartão e boleto de demonstração) — nenhuma compra real é processada.

## Funcionalidades

### Loja
- Catálogo por categorias (jaquetas, moletons, calças, tênis e acessórios), com produtos em grade de dois em dois e fileira de tênis arrastável para o lado
- Busca com sugestões relacionadas enquanto digita
- Página de produto em nova aba, com galeria de até 8 fotos, tamanhos e produtos parecidos
- Sacola (BAG) com quantidades, cupom de desconto e barra de frete grátis
- Checkout em etapas (dados → entrega → pagamento → revisão), com pagamento **simulado** via Pix, cartão de crédito com parcelamento de 1x a 10x sem juros e boleto
- Login do cliente com "Meus pedidos", recuperar senha e favoritos
- "Avise-me quando voltar" para tamanhos esgotados
- Rastreio de entrega com linha do tempo do pedido (também consultável por código, sem login)
- Layout responsivo, pensado primeiro para o celular, com topo compacto e letras legíveis

### Painel de administração (ADM)
- Site separado para gerenciar a loja, protegido por chave de acesso
- Cadastro e edição de produtos, com upload de fotos (galeria)
- Estoque por tamanho, com baixa automática a cada pedido
- Pedidos chegando ao vivo no painel, com atualização de status da entrega
- Cupons de desconto gerenciáveis (percentual, validade e valor mínimo)
- Lista de clientes e de interessados em produtos esgotados

## Tecnologias

- **Frontend:** HTML5, CSS3 e JavaScript moderno (versão em arquivo único) e **React** com Vite (componentes, hooks e Context API para a sacola)
- **Backend:** Node.js + Express — repositório [`nordz-backend`](https://github.com/guuholiveira2202-png/nordz-backend), publicado no Render
- **Publicação:** GitHub Pages (frontend) e Render (backend)
- Sem frameworks de CSS: todo o visual é CSS próprio, com comentários em português no código

## Como rodar localmente

### Loja (HTML)
Abra a pasta no VS Code, clique com o botão direito em `index.html` → **Open with Live Server**. Permita pop-ups (o produto abre em nova aba; se o navegador bloquear, abre em modal na mesma página).

### Loja (React)
```bash
cd react
npm install
npm run dev
```

### Painel ADM
Abra `admin/admin.html` pelo Live Server e informe a chave de acesso configurada no backend.

### Backend
Para a loja mostrar os produtos do ADM, os pedidos caírem no painel e estoque/cupons valerem, rode o backend (repositório `nordz-backend`):
```bash
npm install
npm start
```
Sem o backend, a loja funciona em **modo demonstração**, com dados locais e checkout simulado.

A constante `URL_BACKEND` no código aponta para o backend: em `localhost` usa `http://localhost:3333`; publicado, usa a URL do Render.

## Estrutura do repositório

```
nordz-store/
  index.html        a loja em arquivo único (HTML + CSS + JS)
  admin/
    admin.html      painel de administração separado
  react/            a mesma loja em React (Vite)
    src/
      components/   componentes da interface
      context/      estado global da sacola (Context API)
      data/         dados e configuração do backend
      utils/        funções auxiliares (checkout, favoritos)
```

## Observações

- Pagamento totalmente simulado: para vender de verdade seria necessário um gateway de pagamento, banco de dados e autenticação reforçada.
- O backend roda no plano gratuito do Render, que "dorme" sem uso — a primeira abertura pode demorar alguns segundos.

---

Feito por [Gustavo](https://github.com/guuholiveira2202-png) — projeto de estudo em desenvolvimento web.
