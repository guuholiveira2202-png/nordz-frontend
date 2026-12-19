// Abrir produto em nova aba (Blob URL), igual à versão HTML.
// A página gerada é autossuficiente e adiciona na BAG chamando
// window.opener.nordzAdicionarNaSacola (função exposta pelo App).
import {
  CHAVE_SACOLA,
  FRETE_GRATIS_A_PARTIR_DE,
  obterCategorias,
  obterProdutos,
  urlFoto,
} from "../data/produtos.js";

    // ---------- Produto em nova aba (Blob URL) ----------
    // Clicar num produto gera uma página de detalhe completa e abre numa
    // nova aba com Blob URL (window.open + URL.createObjectURL).
    // Se o navegador bloquear pop-ups, quem chama usa o modal como reserva.
    const escaparHtmlPagina = (texto) => String(texto).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

    // Este script roda DENTRO da nova aba. Ele é autossuficiente: usa só os
    // dados injetados na página gerada (PRODUTOS, CATEGORIAS etc.) e, pra
    // adicionar na BAG, chama a loja que abriu a aba (window.opener).
    const scriptPaginaProduto = () => {
      // Dados injetados via globalThis: assim o build minificado do React
      // não renomeia as referências dentro desta função (ela vira texto).
      const { PRODUTOS, CATEGORIAS, PRODUTO_INICIAL_ID, FRETE_GRATIS_A_PARTIR_DE, CHAVE_SACOLA } = globalThis;
      const $ = (seletor) => document.querySelector(seletor);
      const escaparHtml = (texto) => String(texto).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
      }[c]));
      const formatarPreco = (valor) =>
        (Number(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      const nomeCategoria = (id) => CATEGORIAS.find((c) => c.id === id)?.nome ?? id;
      const descontoPct = ({ preco, precoAntigo }) =>
        precoAntigo > preco ? Math.round((1 - preco / precoAntigo) * 100) : 0;
      const estrelas = (avaliacao) => {
        const cheias = Math.min(5, Math.max(0, Math.round(Number(avaliacao) || 0)));
        return "★".repeat(cheias) + "☆".repeat(5 - cheias);
      };
      const tamanhoEsgotado = (p, t) => Boolean(p.estoque) && (p.estoque[t] ?? 0) <= 0;
      const tamanhoPadrao = (p) => {
        const preferido = p.tamanhos.includes("41") ? "41" : p.tamanhos.includes("M") ? "M" : p.tamanhos[0];
        return tamanhoEsgotado(p, preferido)
          ? (p.tamanhos.find((t) => !tamanhoEsgotado(p, t)) ?? preferido)
          : preferido;
      };

      let produtoAtual = PRODUTOS.find((p) => p.id === PRODUTO_INICIAL_ID) ?? PRODUTOS[0];
      let tamanhoEscolhido = tamanhoPadrao(produtoAtual);
      let quantidade = 1;

      const mostrarStatus = (mensagem, erro = false) => {
        const status = $("#status");
        status.textContent = mensagem;
        status.className = erro ? "status erro" : "status";
        status.hidden = false;
      };

      // Reserva: grava direto no localStorage da loja (mesma chave nordz-sacola).
      const salvarNaSacolaLocal = () => {
        try {
          const salvo = JSON.parse(localStorage.getItem(CHAVE_SACOLA) ?? "null") ?? {};
          const sacola = Array.isArray(salvo.sacola) ? salvo.sacola : [];
          const existente = sacola.find(
            (item) => item.id === produtoAtual.id && item.tamanho === tamanhoEscolhido
          );
          if (existente) existente.quantidade = (Number(existente.quantidade) || 0) + quantidade;
          else sacola.push({ id: produtoAtual.id, tamanho: tamanhoEscolhido, quantidade });
          localStorage.setItem(CHAVE_SACOLA, JSON.stringify({
            sacola,
            cupomAplicado: salvo.cupomAplicado ?? null,
            cupomDescontoPct: salvo.cupomDescontoPct ?? 0,
          }));
          return true;
        } catch {
          return false;
        }
      };

      const adicionarNaBag = (comprarAgora = false) => {
        // Caminho principal: a aba da loja que abriu esta página (window.opener)
        // expõe nordzAdicionarNaSacola e atualiza a sacola na hora.
        let viaLoja = false;
        try {
          if (
            window.opener &&
            !window.opener.closed &&
            typeof window.opener.nordzAdicionarNaSacola === "function"
          ) {
            const entrou = window.opener.nordzAdicionarNaSacola(
              produtoAtual.id,
              tamanhoEscolhido,
              quantidade,
              { silencioso: comprarAgora }
            );
            if (entrou === false) {
              mostrarStatus("⚠️ Não entrou na BAG: tamanho esgotado ou estoque máximo já na sacola.", true);
              return;
            }
            viaLoja = true;
            if (comprarAgora && typeof window.opener.nordzAbrirSacola === "function") {
              window.opener.nordzAbrirSacola();
              window.opener.focus();
            }
          }
        } catch {
          viaLoja = false;
        }

        if (viaLoja) {
          mostrarStatus(comprarAgora
            ? `✅ ${produtoAtual.nome} (tam. ${tamanhoEscolhido}) entrou na BAG — a sacola abriu na aba da loja.`
            : `✅ ${produtoAtual.nome} (tam. ${tamanhoEscolhido}) entrou na BAG da loja.`);
          return;
        }
        // Sem opener (aba aberta solta): salva no localStorage e avisa pra voltar.
        if (salvarNaSacolaLocal()) {
          mostrarStatus(
            `✅ ${produtoAtual.nome} (tam. ${tamanhoEscolhido}) foi salvo na BAG. Volte à aba da loja para ver e finalizar.`
          );
        } else {
          mostrarStatus(
            "⚠️ Não consegui acessar a BAG daqui. Volte à aba da loja e adicione por lá.",
            true
          );
        }
      };

      const desenhar = () => {
        const p = produtoAtual;
        const pct = descontoPct(p);
        const parecidos = PRODUTOS
          .filter((outro) => outro.categoria === p.categoria && outro.id !== p.id)
          .slice(0, 3);
        document.title = `${p.nome} — NORDZ`;

        $("#conteudo").innerHTML = `
          <div class="grade">
            <div class="foto">
              <img src="${escaparHtml(p.imagem)}" alt="${escaparHtml(p.nome)}">
              ${pct ? `<span class="selo">-${pct}%</span>` : ""}
              ${p.novo ? `<span class="selo selo-novo">NOVO</span>` : ""}
            </div>
            <section class="info">
              <p class="microtexto">[ COLEÇÃO ÁRTICA 01 ] [ ${escaparHtml(nomeCategoria(p.categoria).toUpperCase())} ]</p>
              <p class="categoria">${escaparHtml(nomeCategoria(p.categoria))}${p.novo ? " · lançamento" : ""}</p>
              <h1>${escaparHtml(p.nome)}</h1>
              <p class="avaliacao">${estrelas(p.avaliacao)}
                <span>${(Number(p.avaliacao) || 0).toFixed(1)} (${p.avaliacoes ?? 0} avaliações)</span></p>
              ${p.precoAntigo ? `<p class="preco-antigo">${formatarPreco(p.precoAntigo)}${pct ? ` (-${pct}%)` : ""}</p>` : ""}
              <p class="preco">${formatarPreco(p.preco)}</p>
              <p class="parcelas">em até 10x de ${formatarPreco(p.preco / 10)} sem juros</p>
              <p class="descricao">${escaparHtml(p.descricao)}</p>

              <p class="rotulo">Tamanho: <span id="tamanho-atual">${escaparHtml(tamanhoEscolhido)}</span></p>
              <div class="tamanhos" role="group" aria-label="Escolher tamanho">
                ${p.tamanhos.map((t) => `
                  <button type="button" class="tamanho ${t === tamanhoEscolhido ? "selecionado" : ""} ${tamanhoEsgotado(p, t) ? "esgotado" : ""}"
                          data-tamanho="${escaparHtml(t)}" aria-pressed="${t === tamanhoEscolhido}"
                          ${tamanhoEsgotado(p, t) ? 'disabled title="Esgotado"' : ""}>${escaparHtml(t)}${tamanhoEsgotado(p, t) ? " · esgotado" : ""}</button>`).join("")}
              </div>

              <p class="rotulo">Quantidade</p>
              <div class="quantidade">
                <button type="button" data-qtd="-1" aria-label="Diminuir quantidade">−</button>
                <strong id="quantidade-atual">${quantidade}</strong>
                <button type="button" data-qtd="1" aria-label="Aumentar quantidade">+</button>
              </div>

              <div class="acoes">
                <button type="button" class="botao-adicionar" id="adicionar" ${tamanhoEsgotado(p, tamanhoEscolhido) ? "disabled" : ""}>${tamanhoEsgotado(p, tamanhoEscolhido) ? "Esgotado" : "Adicionar à BAG"}</button>
                <button type="button" class="botao-secundario" id="comprar-agora" ${tamanhoEsgotado(p, tamanhoEscolhido) ? "disabled" : ""}>Comprar agora</button>
              </div>
              <p class="entrega">🚚 Frete grátis a partir de ${formatarPreco(FRETE_GRATIS_A_PARTIR_DE)} · ↩️ Troca de tamanho em até 30 dias</p>
            </section>
          </div>
          ${parecidos.length ? `
            <section class="parecidos">
              <h2>Você também pode gostar</h2>
              <div class="parecidos-grade">
                ${parecidos.map((outro) => `
                  <button type="button" class="parecido" data-parecido="${outro.id}">
                    <img src="${escaparHtml(outro.imagem)}" alt="${escaparHtml(outro.nome)}" loading="lazy">
                    <span><strong>${escaparHtml(outro.nome)}</strong><span>${formatarPreco(outro.preco)}</span></span>
                  </button>`).join("")}
              </div>
            </section>` : ""}`;
      };

      document.addEventListener("click", (evento) => {
        const botaoTamanho = evento.target.closest("[data-tamanho]");
        if (botaoTamanho) {
          tamanhoEscolhido = botaoTamanho.dataset.tamanho;
          desenhar();
          return;
        }
        const botaoQtd = evento.target.closest("[data-qtd]");
        if (botaoQtd) {
          const teto = Math.min(10, produtoAtual.estoque?.[tamanhoEscolhido] ?? 10);
          quantidade = Math.max(1, Math.min(Math.max(1, teto), quantidade + Number(botaoQtd.dataset.qtd)));
          $("#quantidade-atual").textContent = quantidade;
          return;
        }
        if (evento.target.closest("#adicionar")) {
          adicionarNaBag(false);
          return;
        }
        if (evento.target.closest("#comprar-agora")) {
          adicionarNaBag(true);
          return;
        }
        // Parecido clicado: troca o conteúdo desta aba pelo outro produto.
        const parecido = evento.target.closest("[data-parecido]");
        if (parecido) {
          const outro = PRODUTOS.find((p) => p.id === Number(parecido.dataset.parecido));
          if (!outro) return;
          produtoAtual = outro;
          tamanhoEscolhido = tamanhoPadrao(outro);
          quantidade = 1;
          $("#status").hidden = true;
          desenhar();
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        if (evento.target.closest("#voltar-loja")) {
          try {
            if (window.opener && !window.opener.closed) {
              window.opener.focus();
              window.close();
              return;
            }
          } catch { /* segue pro aviso abaixo */ }
          mostrarStatus("⚠️ Esta aba não está ligada à loja. Volte para a aba da loja manualmente.", true);
        }
      });

      desenhar();
    };

    // Monta a página de detalhe completa (HTML + CSS + JS embutidos).
    const paginaProdutoHtml = (produto) => {
      // Dados injetados na nova aba; o replace evita fechar o script sem querer.
      const dados = JSON.stringify({
        PRODUTOS: obterProdutos().map((item) => ({ ...item, imagem: urlFoto(item.imagem) })),
        CATEGORIAS: obterCategorias(),
      }).replace(/</g, "\\u003c");
      return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escaparHtmlPagina(produto.nome)} — NORDZ</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&family=Oswald:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: "Inter", system-ui, sans-serif; color: #e8f0f7;
      background:
        linear-gradient(rgba(38,58,78,.90), rgba(38,58,78,.95)),
        url("https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&q=80") center/cover fixed;
    }
    header {
      display: flex; align-items: center; justify-content: space-between; gap: 1rem;
      padding: .9rem 1.5rem; background: rgba(22,34,46,.94); border-bottom: 1px solid #33506e;
      position: sticky; top: 0; z-index: 5;
    }
    .logo { font-family: "Oswald", sans-serif; font-size: 1.9rem; font-weight: 700; letter-spacing: -.03em; color: #fff; }
    .logo span { color: #a8c8e8; }
    #voltar-loja {
      background: transparent; color: #e8f0f7; border: 1.5px solid #7fa6c9; border-radius: 999px;
      padding: .6rem 1.1rem; font: inherit; font-weight: 800; font-size: .82rem;
      letter-spacing: .12em; text-transform: uppercase; cursor: pointer;
    }
    #voltar-loja:hover { background: rgba(127,166,201,.18); }
    main { max-width: 1180px; margin: 0 auto; padding: clamp(1rem, 3vw, 2.2rem); }
    .status {
      max-width: 1180px; margin: 1rem auto 0; padding: .85rem 1.1rem; border-radius: 8px;
      background: #17351f; color: #d9f2df; font-weight: 700;
    }
    .status.erro { background: #4a1f1f; color: #f6dddd; }
    .grade {
      display: grid; grid-template-columns: 1fr 1fr; overflow: hidden;
      background: #eef4fa; color: #16222e; border-radius: 8px;
      box-shadow: 0 24px 56px rgba(13,13,15,.28);
    }
    .foto { position: relative; background: #a9c6de; }
    .foto img { width: 100%; height: 100%; min-height: 520px; object-fit: cover; display: block; }
    .selo {
      position: absolute; top: 1rem; left: 1rem; background: #16222e; color: #fff;
      border-radius: 3px; padding: .3rem .6rem; font-weight: 800; font-size: .85rem;
    }
    .selo-novo { left: auto; right: 1rem; background: #e8f0f7; color: #16222e; }
    .info { padding: clamp(1.4rem, 3vw, 2.4rem); }
    .microtexto { font-size: .68rem; letter-spacing: .28em; text-transform: uppercase; color: #4a6b8a; font-weight: 700; }
    .categoria { text-transform: uppercase; letter-spacing: .16em; font-size: .72rem; font-weight: 800; color: #4a6b8a; margin: .8rem 0 0; }
    h1, h2 { font-family: "Oswald", sans-serif; text-transform: uppercase; line-height: 1.05; }
    h1 { font-size: clamp(2rem, 4vw, 3rem); margin: .35rem 0 .5rem; }
    .avaliacao { color: #b97d10; margin: 0 0 .6rem; }
    .avaliacao span { color: #4a6b8a; font-size: .9rem; }
    .preco-antigo { color: #4a6b8a; text-decoration: line-through; margin: 0; }
    .preco { font-size: 2rem; font-weight: 900; color: #101c28; margin: .15rem 0; }
    .parcelas { color: #2c4a66; font-weight: 700; margin: 0 0 1rem; }
    .descricao { color: #4a6b8a; line-height: 1.6; }
    .rotulo { font-weight: 800; margin: 1.3rem 0 .55rem; }
    .tamanhos { display: flex; flex-wrap: wrap; gap: .5rem; }
    .tamanho {
      min-width: 3rem; padding: .65rem .8rem; border: 1.5px solid #b9d2e8; border-radius: 999px;
      background: #fff; color: #16222e; font: inherit; font-weight: 800; cursor: pointer;
    }
    .tamanho:hover { border-color: #4a6b8a; }
    .tamanho.selecionado { background: #16222e; border-color: #16222e; color: #fff; }
    .tamanho.esgotado { opacity: .45; text-decoration: line-through; cursor: not-allowed; }
    .botao-adicionar:disabled, .botao-secundario:disabled { opacity: .5; cursor: not-allowed; }
    .quantidade {
      display: inline-flex; align-items: center; gap: 1rem; border: 1.5px solid #b9d2e8;
      border-radius: 999px; padding: .35rem .8rem; background: #fff;
    }
    .quantidade button { border: none; background: none; font-size: 1.25rem; font-weight: 900; cursor: pointer; color: #16222e; }
    .acoes { display: flex; gap: .8rem; flex-wrap: wrap; margin-top: 1.7rem; }
    .botao-adicionar, .botao-secundario {
      flex: 1; min-width: 210px; padding: 1rem 1.2rem; border-radius: 4px; font: inherit;
      font-weight: 900; letter-spacing: .1em; text-transform: uppercase; cursor: pointer;
    }
    .botao-adicionar { background: #16222e; color: #fff; border: 1.5px solid #16222e; }
    .botao-adicionar:hover { background: #2c4a66; }
    .botao-secundario { background: transparent; color: #16222e; border: 1.5px solid #16222e; }
    .botao-secundario:hover { background: #dbe7f2; }
    .entrega { color: #4a6b8a; font-size: .9rem; margin-top: 1.1rem; }
    .parecidos { margin-top: 2rem; }
    .parecidos h2 { color: #fff; font-size: 1.8rem; }
    .parecidos-grade { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
    .parecido {
      display: flex; gap: .9rem; align-items: center; text-align: left; padding: .7rem;
      background: linear-gradient(180deg, #d7e6f3, #b9d2e8); color: #16222e; border: none;
      border-radius: 4px; font: inherit; cursor: pointer;
      clip-path: polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 18px 100%, 0 calc(100% - 18px));
    }
    .parecido img { width: 76px; height: 76px; object-fit: cover; display: block; }
    .parecido strong, .parecido span span { display: block; }
    .parecido span span { color: #2c4a66; font-weight: 800; margin-top: .25rem; }
    button:focus-visible { outline: 3px solid rgba(168,200,232,.9); outline-offset: 2px; }
    @media (max-width: 760px) {
      .grade { grid-template-columns: 1fr; }
      .foto img { min-height: 320px; max-height: 430px; }
      .parecidos-grade { grid-template-columns: 1fr; }
      header { padding: .8rem 1rem; }
      .status { margin-inline: 1rem; }
    }
  </style>
</head>
<body>
  <header>
    <div class="logo">NORDZ<span>.</span></div>
    <button type="button" id="voltar-loja">← Voltar à loja</button>
  </header>
  <p class="status" id="status" role="status" hidden></p>
  <main id="conteudo"></main>
  <script>
    Object.assign(globalThis, ${dados});
    globalThis.PRODUTO_INICIAL_ID = ${JSON.stringify(produto.id)};
    globalThis.FRETE_GRATIS_A_PARTIR_DE = ${FRETE_GRATIS_A_PARTIR_DE};
    globalThis.CHAVE_SACOLA = ${JSON.stringify(CHAVE_SACOLA)};
    (${scriptPaginaProduto.toString()})();
  <\/script>
</body>
</html>`;
    };

    // Abre a página do produto numa nova aba via Blob URL.
    // Retorna false se o navegador bloquear (aí quem chama abre o modal).
    export const abrirProdutoNovaAba = (produto) => {
      try {
        const blob = new Blob([paginaProdutoHtml(produto)], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const novaAba = window.open(url, "_blank");
        if (!novaAba) {
          URL.revokeObjectURL(url);
          return false;
        }
        // Mantém o window.opener ligado pra nova aba adicionar na BAG daqui.
        novaAba.opener = window;
        // Revoga depois que a aba já carregou, pra não vazar memória.
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return true;
      } catch {
        return false;
      }
    };
