// Abrir produto em nova aba (Blob URL), igual à versão HTML.
// A página gerada é autossuficiente e adiciona na BAG chamando
// window.opener.nordzAdicionarNaSacola (função exposta pelo App).
import {
  CHAVE_SACOLA,
  FRETE_GRATIS_A_PARTIR_DE,
  URL_BACKEND,
  imagensDoProduto,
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
      const { PRODUTOS, CATEGORIAS, PRODUTO_INICIAL_ID, FRETE_GRATIS_A_PARTIR_DE, CHAVE_SACOLA, URL_BACKEND } = globalThis;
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
      // Galeria: fotos já vêm saneadas da loja (máx. 8, capa primeiro);
      // aqui só confere de novo, sem repetir, com reserva pra [imagem].
      const fotosDoProduto = (p) => {
        const validas = [...new Set(
          (Array.isArray(p.imagens) ? p.imagens : [])
            .filter((f) => typeof f === "string" && /^https?:\/\//i.test(f.trim()))
            .map((f) => f.trim())
        )].slice(0, 8);
        if (validas.length > 0) return validas;
        return typeof p.imagem === "string" && p.imagem ? [p.imagem] : [];
      };

      let produtoAtual = PRODUTOS.find((p) => p.id === PRODUTO_INICIAL_ID) ?? PRODUTOS[0];
      let tamanhoEscolhido = tamanhoPadrao(produtoAtual);
      let quantidade = 1;
      let indiceFoto = 0;
      // Avise-me (tamanho esgotado): sessão da loja no mesmo aparelho
      // pré-preenche nome/e-mail e manda o token junto, se logado.
      const sessaoConta = (() => {
        try {
          const salva = JSON.parse(localStorage.getItem("nordz-conta") ?? "null");
          return salva?.token && salva?.usuario ? salva : null;
        } catch { return null; }
      })();
      let aviseAberto = false;
      let aviseNome = sessaoConta?.usuario?.nome ?? "";
      let aviseEmail = sessaoConta?.usuario?.email ?? "";
      let aviseErro = "";
      let aviseSucesso = "";
      let aviseEnviando = false;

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

      // Troca só a foto da galeria (sem redesenhar a página inteira):
      // imagem grande, contador, bolinha e miniatura ativas.
      const irParaFoto = (novoIndice) => {
        const fotos = fotosDoProduto(produtoAtual);
        if (fotos.length < 2) return;
        indiceFoto = ((novoIndice % fotos.length) + fotos.length) % fotos.length;
        const img = $("#galeria-foto-atual");
        if (!img) return;
        // Reinicia a animação de entrada trocando o nó pela cópia
        const nova = img.cloneNode(false);
        nova.src = fotos[indiceFoto];
        nova.alt = `${produtoAtual.nome} — foto ${indiceFoto + 1} de ${fotos.length}`;
        nova.loading = indiceFoto === 0 ? "eager" : "lazy";
        img.replaceWith(nova);
        const contador = $("#galeria-contador");
        if (contador) contador.textContent = `📸 ${indiceFoto + 1}/${fotos.length}`;
        document.querySelectorAll("[data-foto-indice]").forEach((botao) => {
          const ativo = Number(botao.dataset.fotoIndice) === indiceFoto;
          botao.classList.toggle("ativa", ativo);
          if (botao.classList.contains("galeria-miniatura")) {
            botao.setAttribute("aria-pressed", String(ativo));
          } else if (ativo) {
            botao.setAttribute("aria-current", "true");
          } else {
            botao.removeAttribute("aria-current");
          }
        });
      };

      const desenhar = () => {
        const p = produtoAtual;
        const pct = descontoPct(p);
        const fotos = fotosDoProduto(p);
        if (indiceFoto >= fotos.length) indiceFoto = 0;
        const selos = `
              ${pct ? `<span class="selo">-${pct}%</span>` : ""}
              ${p.novo ? `<span class="selo selo-novo">NOVO</span>` : ""}`;
        // 1 foto: bloco de sempre. 2+: palco com setas/bolinhas/
        // contador e faixa de miniaturas (lazy fora da capa).
        const blocoFoto = fotos.length < 2 ? `
            <div class="foto">
              <img src="${escaparHtml(fotos[0] ?? p.imagem ?? "")}" alt="${escaparHtml(p.nome)}">
              ${selos}
            </div>` : `
            <div class="foto galeria" role="group" aria-roledescription="galeria de fotos" aria-label="Fotos de ${escaparHtml(p.nome)}">
              <div class="galeria-palco" id="galeria-palco">
                <img id="galeria-foto-atual" class="galeria-foto-atual" src="${escaparHtml(fotos[indiceFoto])}"
                     alt="${escaparHtml(p.nome)} — foto ${indiceFoto + 1} de ${fotos.length}"
                     loading="${indiceFoto === 0 ? "eager" : "lazy"}" decoding="async" draggable="false">
                ${selos}
                <button type="button" class="galeria-seta galeria-seta-anterior" data-foto-anterior aria-label="Foto anterior">‹</button>
                <button type="button" class="galeria-seta galeria-seta-proxima" data-foto-proxima aria-label="Próxima foto">›</button>
                <span class="galeria-contador" id="galeria-contador" aria-live="polite">📸 ${indiceFoto + 1}/${fotos.length}</span>
                <div class="galeria-bolinhas">
                  ${fotos.map((foto, i) => `
                    <button type="button" class="galeria-bolinha ${i === indiceFoto ? "ativa" : ""}" data-foto-indice="${i}"
                            aria-label="Ir para a foto ${i + 1} de ${fotos.length}"${i === indiceFoto ? ' aria-current="true"' : ""}></button>`).join("")}
                </div>
              </div>
              <div class="galeria-miniaturas">
                ${fotos.map((foto, i) => `
                  <button type="button" class="galeria-miniatura ${i === indiceFoto ? "ativa" : ""}" data-foto-indice="${i}"
                          aria-label="Ver foto ${i + 1} de ${fotos.length} de ${escaparHtml(p.nome)}" aria-pressed="${i === indiceFoto}">
                    <img src="${escaparHtml(foto)}" alt="" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" draggable="false">
                  </button>`).join("")}
              </div>
            </div>`;
        const parecidos = PRODUTOS
          .filter((outro) => outro.categoria === p.categoria && outro.id !== p.id)
          .slice(0, 3);
        document.title = `${p.nome} — NORDZ`;

        $("#conteudo").innerHTML = `
          <div class="grade">
            ${blocoFoto}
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
                          ${tamanhoEsgotado(p, t) ? 'title="Esgotado — toque pra pedir aviso"' : ""}>${escaparHtml(t)}${tamanhoEsgotado(p, t) ? " · esgotado" : ""}</button>`).join("")}
              </div>

              ${tamanhoEsgotado(p, tamanhoEscolhido) ? `
              <div class="avise-me">
                <p class="avise-me-texto">😕 O tamanho <strong>${escaparHtml(tamanhoEscolhido)}</strong> está esgotado no momento.</p>
                ${aviseSucesso ? `<p class="avise-me-sucesso" role="status">✅ ${escaparHtml(aviseSucesso)}</p>`
                : !aviseAberto ? `<button type="button" class="botao-avise-me" data-avise-abrir>🔔 Avise-me quando voltar</button>`
                : `
                <div class="avise-me-form">
                  <label>Nome <span class="opcional">(opcional)</span>
                    <input id="avise-nome" autocomplete="name" placeholder="Como você quer ser chamado(a)" value="${escaparHtml(aviseNome)}">
                  </label>
                  <label>E-mail
                    <input id="avise-email" type="email" autocomplete="email" inputmode="email" placeholder="voce@email.com" value="${escaparHtml(aviseEmail)}" aria-invalid="${Boolean(aviseErro)}">
                  </label>
                  ${aviseErro ? `<p class="avise-me-erro" role="alert">⚠️ ${escaparHtml(aviseErro)}</p>` : ""}
                  <div class="avise-me-acoes">
                    <button type="button" class="botao-avise-me" data-avise-enviar ${aviseEnviando ? "disabled" : ""}>${aviseEnviando ? "Cadastrando…" : "🔔 Avise-me quando voltar"}</button>
                    <button type="button" class="avise-me-cancelar" data-avise-cancelar ${aviseEnviando ? "disabled" : ""}>Cancelar</button>
                  </div>
                  ${aviseEnviando ? `<p class="avise-me-texto" role="status">Cadastrando seu aviso… se o servidor estiver acordando, pode levar até 1 minuto.</p>` : ""}
                </div>`}
              </div>` : ""}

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

      // POST /api/produtos/:id/avise-me { tamanho, email, nome }
      // (Bearer se logado). Erro do servidor aparece como veio.
      const enviarAviseMe = async () => {
        if (aviseEnviando) return;
        aviseNome = $("#avise-nome")?.value ?? aviseNome;
        aviseEmail = $("#avise-email")?.value ?? aviseEmail;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(aviseEmail.trim())) {
          aviseErro = "Digite um e-mail válido, tipo voce@email.com.";
          desenhar();
          $("#avise-email")?.focus();
          return;
        }
        aviseEnviando = true;
        aviseErro = "";
        desenhar();
        try {
          const resposta = await fetch(
            `${URL_BACKEND}/api/produtos/${encodeURIComponent(produtoAtual.id)}/avise-me`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(sessaoConta?.token
                  ? { Authorization: `Bearer ${sessaoConta.token}` }
                  : {}),
              },
              body: JSON.stringify({
                tamanho: tamanhoEscolhido,
                email: aviseEmail.trim(),
                nome: aviseNome.trim(),
              }),
              signal: AbortSignal.timeout(60_000),
            }
          );
          const corpo = await resposta.json().catch(() => ({}));
          if (!resposta.ok) {
            aviseErro = corpo.erro || "Não consegui cadastrar o aviso agora. Tente de novo em instantes.";
            mostrarStatus(`⚠️ ${aviseErro}`, true);
            return;
          }
          aviseSucesso = (typeof corpo.mensagem === "string" && corpo.mensagem)
            || `Pronto! Avisaremos ${aviseEmail.trim()} quando o tamanho ${tamanhoEscolhido} de ${produtoAtual.nome} voltar. 🔔`;
          aviseAberto = false;
          mostrarStatus(`🔔 ${aviseSucesso}`);
        } catch (falha) {
          aviseErro = falha?.name === "TimeoutError" || falha?.name === "AbortError"
            ? "O servidor demorou demais pra responder (ele pode estar acordando). Tente de novo em instantes."
            : "Não consegui falar com o servidor agora — confira sua conexão e tente de novo.";
          mostrarStatus(`⚠️ ${aviseErro}`, true);
        } finally {
          aviseEnviando = false;
          desenhar();
        }
      };

      // Digitar no avise-me não redesenha (só guarda o valor)
      document.addEventListener("input", (evento) => {
        if (evento.target.id === "avise-nome") aviseNome = evento.target.value;
        if (evento.target.id === "avise-email") aviseEmail = evento.target.value;
      });
      // Enter nos campos do avise-me envia (sem form na página)
      document.addEventListener("keydown", (evento) => {
        if (evento.key !== "Enter") return;
        if (evento.target.id !== "avise-nome" && evento.target.id !== "avise-email") return;
        evento.preventDefault();
        enviarAviseMe();
      });

      document.addEventListener("click", (evento) => {
        if (evento.target.closest("[data-foto-anterior]")) {
          irParaFoto(indiceFoto - 1);
          return;
        }
        if (evento.target.closest("[data-foto-proxima]")) {
          irParaFoto(indiceFoto + 1);
          return;
        }
        const botaoFoto = evento.target.closest("[data-foto-indice]");
        if (botaoFoto) {
          irParaFoto(Number(botaoFoto.dataset.fotoIndice));
          return;
        }
        const botaoTamanho = evento.target.closest("[data-tamanho]");
        if (botaoTamanho) {
          tamanhoEscolhido = botaoTamanho.dataset.tamanho;
          aviseAberto = false;
          aviseErro = "";
          aviseSucesso = "";
          desenhar();
          return;
        }
        if (evento.target.closest("[data-avise-abrir]")) {
          aviseAberto = true;
          desenhar();
          $("#avise-email")?.focus();
          return;
        }
        if (evento.target.closest("[data-avise-cancelar]")) {
          aviseAberto = false;
          aviseErro = "";
          desenhar();
          return;
        }
        if (evento.target.closest("[data-avise-enviar]")) {
          enviarAviseMe();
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
          indiceFoto = 0; // parecido abre na capa, com a galeria dele
          aviseAberto = false;
          aviseErro = "";
          aviseSucesso = "";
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

      // Teclado ←/→ troca a foto da galeria (sem roubar seta de campo)
      document.addEventListener("keydown", (evento) => {
        if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
        if (evento.target.closest?.("input, textarea, select, [contenteditable]")) return;
        if (fotosDoProduto(produtoAtual).length < 2) return;
        evento.preventDefault();
        irParaFoto(indiceFoto + (evento.key === "ArrowRight" ? 1 : -1));
      });

      // Swipe no palco: arrasto horizontal de verdade (>= 40px)
      let toqueInicial = null;
      document.addEventListener("touchstart", (evento) => {
        if (!evento.target.closest("#galeria-palco")) return;
        const toque = evento.touches[0];
        toqueInicial = toque ? { x: toque.clientX, y: toque.clientY } : null;
      }, { passive: true });
      document.addEventListener("touchend", (evento) => {
        const inicio = toqueInicial;
        toqueInicial = null;
        const toque = evento.changedTouches[0];
        if (!inicio || !toque || !evento.target.closest("#galeria-palco")) return;
        const dx = toque.clientX - inicio.x;
        const dy = toque.clientY - inicio.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        irParaFoto(indiceFoto + (dx < 0 ? 1 : -1));
      }, { passive: true });

      desenhar();
    };

    // Monta a página de detalhe completa (HTML + CSS + JS embutidos).
    const paginaProdutoHtml = (produto) => {
      // Dados injetados na nova aba; o replace evita fechar o script sem querer.
      const dados = JSON.stringify({
        // imagem = capa e imagens = galeria inteira, já com URL completa
        PRODUTOS: obterProdutos().map((item) => {
          const imagens = imagensDoProduto(item).map(urlFoto);
          return { ...item, imagem: imagens[0] ?? urlFoto(item.imagem), imagens };
        }),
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
        url("https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=65") center/cover;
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
    /* Galeria (2+ fotos): palco + setas/bolinhas/contador + miniaturas.
       Sem azul ao tocar; 1 foto só mantém o bloco .foto de sempre. */
    button { -webkit-tap-highlight-color: transparent; }
    .foto.galeria { display: flex; flex-direction: column; min-width: 0; }
    .galeria-palco {
      position: relative; flex: 1; min-height: 520px; overflow: hidden;
      background: #a9c6de; touch-action: pan-y;
      -webkit-tap-highlight-color: transparent;
    }
    .foto .galeria-palco > img.galeria-foto-atual {
      position: absolute; inset: 0; width: 100%; height: 100%;
      min-height: 0; max-height: none; object-fit: cover; display: block;
      user-select: none; -webkit-user-drag: none;
      animation: galeria-entrar .35s cubic-bezier(.22,.61,.21,1) both;
    }
    @keyframes galeria-entrar {
      from { opacity: .35; transform: scale(1.02); }
      to { opacity: 1; transform: none; }
    }
    .galeria-palco .selo { z-index: 3; }
    .galeria-seta {
      position: absolute; top: 50%; transform: translateY(-50%); z-index: 3;
      width: 2.75rem; height: 2.75rem; border-radius: 50%;
      border: 1px solid rgba(168,200,232,.65);
      background: rgba(16,28,40,.72); color: #e8f0f7;
      font: inherit; font-size: 1.7rem; line-height: 1; font-weight: 700;
      display: flex; align-items: center; justify-content: center; cursor: pointer;
      transition: background .2s ease, transform .2s ease;
    }
    .galeria-seta-anterior { left: .8rem; }
    .galeria-seta-proxima { right: .8rem; }
    .galeria-seta:hover { background: rgba(44,74,102,.92); }
    .galeria-seta:active { transform: translateY(-50%) scale(.93); }
    .galeria-contador {
      position: absolute; bottom: .8rem; left: .8rem; z-index: 3;
      background: rgba(16,28,40,.78); color: #e8f0f7;
      border: 1px solid rgba(168,200,232,.5); border-radius: 999px;
      font-size: .75rem; font-weight: 800; letter-spacing: .06em;
      padding: .28rem .65rem; pointer-events: none;
      font-variant-numeric: tabular-nums;
    }
    .galeria-bolinhas {
      position: absolute; bottom: .8rem; left: 50%; transform: translateX(-50%);
      z-index: 3; display: flex; gap: .45rem; padding: .4rem .6rem;
      background: rgba(16,28,40,.55); border-radius: 999px;
    }
    .galeria-bolinha {
      width: .55rem; height: .55rem; padding: 0; border-radius: 999px;
      border: 1px solid rgba(232,240,247,.8); background: transparent; cursor: pointer;
      transition: background .2s ease, transform .2s ease;
    }
    .galeria-bolinha.ativa { background: #a8c8e8; transform: scale(1.25); }
    .galeria-miniaturas {
      display: flex; gap: .55rem; padding: .7rem;
      overflow-x: auto; overflow-y: hidden; scrollbar-width: none;
      -webkit-overflow-scrolling: touch;
      background: linear-gradient(180deg, #d7e6f3, #b9d2e8);
    }
    .galeria-miniaturas::-webkit-scrollbar { display: none; }
    .galeria-miniatura {
      flex: 0 0 auto; width: 64px; height: 64px; padding: 0;
      border: 2px solid transparent; border-radius: 6px; overflow: hidden;
      background: #a9c6de; cursor: pointer; opacity: .72;
      transition: opacity .2s ease, border-color .2s ease, transform .2s ease;
    }
    .foto .galeria-miniatura img {
      width: 100%; height: 100%; min-height: 0; max-height: none;
      object-fit: cover; display: block; user-select: none; -webkit-user-drag: none;
    }
    .galeria-miniatura:hover { opacity: 1; transform: translateY(-2px); }
    .galeria-miniatura.ativa { opacity: 1; border-color: #16222e; }
    .galeria button:focus-visible { outline: 3px solid rgba(168,200,232,.95); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) {
      .foto .galeria-palco > img.galeria-foto-atual { animation: none !important; }
      .galeria-seta, .galeria-bolinha, .galeria-miniatura { transition: none !important; }
      .galeria-miniatura:hover { transform: none; }
      .galeria-seta:active { transform: translateY(-50%); }
    }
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
    /* Avise-me (tamanho esgotado): mesmo visual do modal da loja */
    .avise-me {
      margin-top: 1rem; padding: 1rem 1.1rem; border-radius: 14px;
      background: #f7fbff; border: 1.5px dashed #a9c6de;
      animation: avise-entrar .3s ease both;
    }
    @keyframes avise-entrar {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: none; }
    }
    .avise-me-texto { color: #33506e; margin: 0 0 .8rem; }
    .avise-me-sucesso { color: #14532d; font-weight: 800; margin: 0; }
    .avise-me-erro { color: #c81e1e; font-weight: 700; margin: 0; }
    .botao-avise-me {
      padding: .85rem 1.2rem; border-radius: 999px; font: inherit;
      font-weight: 900; letter-spacing: .04em; cursor: pointer;
      background: #16222e; color: #fff; border: 1.5px solid #16222e;
      transition: transform .2s ease, opacity .2s ease;
    }
    .botao-avise-me:hover { background: #2c4a66; }
    .botao-avise-me:active { transform: scale(.97); }
    .botao-avise-me:disabled { opacity: .55; cursor: wait; }
    .avise-me-form { display: grid; gap: .8rem; }
    .avise-me-form label { display: grid; gap: .35rem; font-weight: 800; font-size: .9rem; }
    .avise-me-form .opcional { color: #4a6b8a; font-weight: 600; }
    .avise-me-form input {
      width: 100%; min-height: 3rem; padding: .8rem 1rem; font-size: 1rem;
      border: 1.5px solid #a9c6de; border-radius: 12px; background: #fff; color: #16222e;
    }
    .avise-me-form input:focus {
      outline: none; border-color: #2c4a66; box-shadow: 0 0 0 3px rgba(127,166,201,.35);
    }
    .avise-me-form input[aria-invalid="true"] { border-color: #c81e1e; }
    .avise-me-acoes { display: flex; gap: .7rem; flex-wrap: wrap; align-items: center; }
    .avise-me-cancelar {
      background: none; border: none; padding: .6rem .4rem; font: inherit;
      font-weight: 800; color: #2c4a66; text-decoration: underline;
      text-underline-offset: 3px; cursor: pointer;
    }
    @media (prefers-reduced-motion: reduce) {
      .avise-me { animation: none; }
      .botao-avise-me { transition: none; }
      .botao-avise-me:active { transform: none; }
    }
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
      .galeria-palco { flex: none; height: clamp(320px, 78vw, 430px); min-height: 0; }
      .galeria-seta { width: 2.5rem; height: 2.5rem; font-size: 1.5rem; }
      .galeria-seta-anterior { left: .55rem; }
      .galeria-seta-proxima { right: .55rem; }
      .galeria-miniatura { width: 54px; height: 54px; }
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
    globalThis.URL_BACKEND = ${JSON.stringify(URL_BACKEND)};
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
