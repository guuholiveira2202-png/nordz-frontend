// NORDZ em React — a mesma loja da versão HTML, organizada em componentes.
// Layout misturado: estrutura tipo catálogo em página única (menu em pílula,
// hero com círculo, ofertas, FEEDBACK) com a identidade ártica azul.
// Hooks usados: useState (estado), useEffect (efeitos), useMemo (cálculos).
import { useEffect, useMemo, useState } from "react";
import {
  DEPOIMENTOS,
  URL_BACKEND,
  definirCatalogo,
  descontoPct,
  formatarPreco,
  idsMaisVendidos,
  nomeCategoria,
  normalizarTexto,
  obterCategorias,
  obterProdutos,
  produtoPorId,
} from "./data/produtos.js";
import { useCarrinho } from "./context/CarrinhoContext.jsx";
import BuscaTopo from "./components/BuscaTopo.jsx";
import ProductCard from "./components/ProductCard.jsx";
import ProductModal from "./components/ProductModal.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import CheckoutModal from "./components/CheckoutModal.jsx";
import RastreioModal from "./components/RastreioModal.jsx";
import { abrirProdutoNovaAba } from "./utils/abrirProduto.js";

const ORDENACOES = {
  relevancia: (a, b) => b.avaliacao * b.avaliacoes - a.avaliacao * a.avaliacoes,
  "menor-preco": (a, b) => a.preco - b.preco,
  "maior-preco": (a, b) => b.preco - a.preco,
  avaliacao: (a, b) => b.avaliacao - a.avaliacao,
  desconto: (a, b) => descontoPct(b) - descontoPct(a),
};

// Menu em pílula: Início/Mais Vendidos/Promoções/Feedback levam às seções;
// as categorias filtram a vitrine e rolam até ela.
// Menu montado das categorias atuais (categorias novas do ADM entram)
const itensMenu = () => [
  { id: "todas", nome: "Início", destino: "#inicio" },
  // Sem produto avaliado não há seção: o item some em vez de clicar no vazio
  ...(idsMaisVendidos().length > 1
    ? [{ id: "mais-vendidos", nome: "Mais Vendidos 🔥", destino: "#mais-vendidos" }]
    : []),
  ...obterCategorias().map((c) => ({ id: c.id, nome: c.nome, destino: `#cat-${c.id}` })),
  { id: "promocoes", nome: "Promoções", destino: "#promocoes" },
  { id: "feedback", nome: "Feedback", destino: "#feedback" },
];

// Contador da promoção: conta até a meia-noite e atualiza a cada segundo.
function useContadorPromo() {
  const [texto, setTexto] = useState("--:--:--");
  useEffect(() => {
    const atualizar = () => {
      const agora = new Date();
      const meiaNoite = new Date(agora);
      meiaNoite.setHours(24, 0, 0, 0);
      const restante = Math.max(0, meiaNoite - agora);
      const pad = (n) => String(n).padStart(2, "0");
      const h = Math.floor(restante / 3_600_000);
      const m = Math.floor((restante % 3_600_000) / 60_000);
      const s = Math.floor((restante % 60_000) / 1000);
      setTexto(`termina em ${pad(h)}:${pad(m)}:${pad(s)}`);
    };
    atualizar();
    const timer = setInterval(atualizar, 1000);
    return () => clearInterval(timer);
  }, []);
  return texto;
}

// Seletores em pílula de cada seção: ordenação + filtro de tamanho.
function SeletoresSecao({ categoria, ordenacao, aoOrdenar, filtroTamanho, aoFiltrarTamanho }) {
  const tamanhos = [
    ...new Set(
      obterProdutos().filter((p) => p.categoria === categoria.id).flatMap((p) => p.tamanhos)
    ),
  ];
  return (
    <div className="secao-seletores">
      <select
        value={ordenacao}
        onChange={(evento) => aoOrdenar(evento.target.value)}
        aria-label={`Ordenar ${categoria.nome}`}
      >
        <option value="relevancia">Relevância</option>
        <option value="menor-preco">Menor preço</option>
        <option value="maior-preco">Maior preço</option>
        <option value="avaliacao">Melhor avaliação</option>
        <option value="desconto">Maior desconto</option>
      </select>
      <select
        value={filtroTamanho}
        onChange={(evento) => aoFiltrarTamanho(categoria.id, evento.target.value)}
        aria-label={`Filtrar ${categoria.nome} por tamanho`}
      >
        <option value="todos">Todos os tamanhos</option>
        {tamanhos.map((t) => (
          <option key={t} value={t}>
            Tam. {t}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function App() {
  const {
    sacola,
    totalItens,
    toast,
    toastVisivel,
    mostrarToast,
    fecharToast,
    carrinhoAberto,
    setCarrinhoAberto,
    adicionarNaSacola,
    validarSacolaComCatalogo,
  } = useCarrinho();

  const [categoriaAtiva, setCategoriaAtiva] = useState("todas");
  const [busca, setBusca] = useState("");
  const [buscando, setBuscando] = useState(false); // painel de sugestões aberto: menu some
  const [ordenacao, setOrdenacao] = useState("relevancia");
  const [tamanhosFiltro, setTamanhosFiltro] = useState({}); // filtro por seção
  const [produtoAberto, setProdutoAberto] = useState(null);
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [checkoutEnviando, setCheckoutEnviando] = useState(false);
  // Rastreio: null = fechado; objeto = dados iniciais do modal
  // (número/contato preenchidos, consultar sozinho, modo demonstração).
  const [rastreioInicial, setRastreioInicial] = useState(null);
  const [enviandoNewsletter, setEnviandoNewsletter] = useState(false);
  const [emailNewsletter, setEmailNewsletter] = useState("");
  const [mensagemNewsletter, setMensagemNewsletter] = useState("");
  // Sobe quando o catálogo da API chega, pra vitrine redesenhar
  const [versaoCatalogo, setVersaoCatalogo] = useState(0);
  // "carregando" = esperando a API (não mostra o exemplo local);
  // "api" = ela respondeu, mesmo vazia (loja vazia de verdade);
  // "demo" = API fora do ar, vale o catálogo local de exemplo.
  const [fonteCatalogo, setFonteCatalogo] = useState("carregando");
  const contadorPromo = useContadorPromo();

  // Produtos da API (roupas novas do ADM): enquanto ela não responde,
  // a vitrine mostra "carregando" (nada do catálogo local de exemplo,
  // senão os produtos apagados piscam na tela). Se responder — mesmo
  // com lista VAZIA — vale o catálogo dela: loja vazia de verdade.
  // Só com a API fora do ar entra o modo demonstração local.
  // O prazo é longo porque o backend publicado (Render gratuito)
  // dorme sem uso e pode levar ~1 minuto pra acordar.
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const resposta = await fetch(`${URL_BACKEND}/api/produtos`, {
          signal: AbortSignal.timeout(60000),
        });
        if (!resposta.ok) throw new Error(`API respondeu ${resposta.status}`);
        const produtosApi = await resposta.json();
        if (!Array.isArray(produtosApi)) throw new Error("API não devolveu uma lista");
        if (!ativo) return;
        definirCatalogo(produtosApi);
        validarSacolaComCatalogo();
        // Categoria clicada enquanto carregava pode não existir na API
        setCategoriaAtiva((atual) =>
          atual === "todas" || obterCategorias().some((c) => c.id === atual) ? atual : "todas");
        setFonteCatalogo("api");
      } catch {
        if (ativo) setFonteCatalogo("demo"); // backend fora do ar: catálogo local
      }
      if (ativo) setVersaoCatalogo((v) => v + 1);
    })();
    return () => { ativo = false; };
  }, [validarSacolaComCatalogo]);

  // A nova aba do produto chama estas funções via window.opener
  // pra adicionar na BAG da loja e, no "Comprar agora", abrir a sacola.
  useEffect(() => {
    window.nordzAdicionarNaSacola = adicionarNaSacola;
    window.nordzAbrirSacola = () => setCarrinhoAberto(true);
    return () => {
      delete window.nordzAdicionarNaSacola;
      delete window.nordzAbrirSacola;
    };
  }, [adicionarNaSacola, setCarrinhoAberto]);

  // Clique no produto (card, busca ou parecido): abre em NOVA ABA.
  // Se o navegador bloquear pop-ups, cai pro modal aqui mesmo e avisa.
  const abrirProduto = (produto) => {
    if (abrirProdutoNovaAba(produto)) {
      setProdutoAberto(null);
      return;
    }
    setProdutoAberto(produto);
    mostrarToast("⚠️ Permita pop-ups para abrir o produto em nova aba — abri aqui mesmo.");
  };

  // Fecha modal/sacola com a tecla Esc (não fecha o checkout no meio
  // do envio do pedido: a confirmação apareceria do nada depois).
  useEffect(() => {
    const aoTeclar = (evento) => {
      if (evento.key !== "Escape") return;
      setProdutoAberto(null);
      if (!checkoutEnviando) setCheckoutAberto(false);
      setCarrinhoAberto(false);
      setRastreioInicial(null);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [setCarrinhoAberto, checkoutEnviando]);

  // Com modal/sacola/checkout/rastreio aberto, a página atrás não rola
  useEffect(() => {
    const aberto = carrinhoAberto || produtoAberto || checkoutAberto || rastreioInicial;
    if (!aberto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [carrinhoAberto, produtoAberto, checkoutAberto, rastreioInicial]);

  // useMemo: a lista filtrada só é recalculada quando filtro/busca muda.
  // (A ordenação é aplicada por seção, na hora de desenhar.)
  const produtosFiltrados = useMemo(() => {
    // Sem diferenciar maiúsculas nem acentos ("tenis" acha "Tênis")
    const termo = normalizarTexto(busca.trim());
    return obterProdutos().filter(
      (p) => categoriaAtiva === "todas" || p.categoria === categoriaAtiva
    ).filter(
      (p) =>
        !termo ||
        normalizarTexto(
          `${p.nome} ${nomeCategoria(p.categoria)} ${p.descricao}`
        ).includes(termo)
    );
  }, [categoriaAtiva, busca, versaoCatalogo]);

  const categoriasVisiveis =
    categoriaAtiva === "todas"
      ? obterCategorias()
      : obterCategorias().filter((c) => c.id === categoriaAtiva);

  const maisVendidos =
    categoriaAtiva === "todas" && !busca.trim() && idsMaisVendidos().length > 1
      ? idsMaisVendidos().map(produtoPorId).filter(Boolean)
      : [];

  const carregandoCatalogo = fonteCatalogo === "carregando";
  const lojaVazia = fonteCatalogo === "api" && obterProdutos().length === 0;

  const fundoAberto = carrinhoAberto || produtoAberto || checkoutAberto || rastreioInicial;

  // Abre o rastreio (topo/rodapé: formulário vazio; confirmação do
  // checkout: preenchido e, se salvo no servidor, já consultando).
  // A chave remonta o modal a cada abertura, sem estado velho.
  const abrirRastreio = (inicial = {}) =>
    setRastreioInicial({
      numero: "", contato: "", consultar: false, demonstracao: false,
      ...inicial, chave: Date.now() + Math.random(),
    });

  const clicarMenu = ({ id, destino }) => {
    if (id === "mais-vendidos") {
      // A seção só existe sem filtro/busca: limpa antes de rolar
      setCategoriaAtiva("todas");
      setBusca("");
    } else if (id === "todas" || obterCategorias().some((c) => c.id === id)) {
      setCategoriaAtiva(id);
      setBusca(""); // busca antiga escondia a categoria clicada
    }
    // Espera a vitrine redesenhar antes de rolar até a seção.
    // getElementById (não querySelector): categoria com espaço/acento
    // no id gerava seletor inválido e o clique quebrava.
    requestAnimationFrame(() =>
      (document.getElementById(destino.slice(1)) ??
        document.getElementById("vitrine"))?.scrollIntoView({ behavior: "smooth" })
    );
  };

  // Finalizar compra: abre o checkout em etapas (simulação).
  // Ao confirmar, o pedido tenta ir pro backend local; desligado,
  // a confirmação é gerada no próprio navegador.
  const finalizarCompra = () => {
    if (sacola.length === 0) return;
    setCarrinhoAberto(false);
    setCheckoutAberto(true);
  };

  return (
    <>
      {/* Faixa de promoção com contador */}
      <div className="promo-bar">
        <p>
          Coleção Ártica: até <strong>40% OFF</strong> + cupom BEMVINDO10
        </p>
        <span id="promo-contador" aria-label="Tempo restante da promoção">
          {contadorPromo}
        </span>
      </div>

      {/* Topo fixo: cabeçalho + menu em pílula acompanham a rolagem */}
      <div className={`topo-fixo ${buscando ? "buscando" : ""}`}>
        <header>
          <h1>
            NORDZ<span>.</span>
          </h1>
          {/* Pesquisa em pílula com sugestões + BAG na reta do logo + botão preenchido */}
          <div className="acoes-topo">
            <BuscaTopo
              semProdutos={carregandoCatalogo || lojaVazia}
              busca={busca}
              aoMudarBusca={setBusca}
              aoAbrirProduto={abrirProduto}
              aoMudarAberto={setBuscando}
            />
            <button
              type="button"
              id="botao-sacola"
              aria-label="Abrir sacola"
              onClick={() => setCarrinhoAberto(true)}
            >
              BAG <span id="contador-sacola">{totalItens}</span>
            </button>
            {/* Rastreio no topo: texto no desktop, só o 🚚 no celular */}
            <button
              type="button"
              id="botao-rastreio"
              aria-label="Acompanhar entrega"
              onClick={() => abrirRastreio()}
            >
              <span aria-hidden="true">🚚</span>
              <span className="botao-rastreio-texto">Acompanhar entrega</span>
            </button>
          </div>
        </header>

        {/* Menu em pílula larga */}
        <nav className="categorias" aria-label="Categorias" aria-hidden={buscando}>
          <div className="menu-pilula">
            {itensMenu().map((item) => (
              <button
                key={item.id}
                type="button"
                className={categoriaAtiva === item.id ? "ativo" : ""}
                aria-pressed={categoriaAtiva === item.id}
                onClick={() => clicarMenu(item)}
              >
                {item.nome}
              </button>
            ))}
          </div>
        </nav>
      </div>

      <main>
        {/* Hero centralizado com círculo de glow */}
        <section className="hero" id="inicio">
          <div className="hero-circulo" aria-hidden="true">
            <strong>
              NORDZ<span>.</span>
            </strong>
            <small>Coleção Ártica</small>
          </div>
          <p className="microtexto">[ COLEÇÃO 01 ] [ INVERNO ] [ DROP LIMITADO ]</p>
          <h2>
            COLEÇÃO
            <br />
            ÁRTICA 01<sup>™</sup>
          </h2>
          <p>
            Puffers prateadas, hoodies pesados e cargos técnicas. Feita pro frio,
            feita pra rua — parcele em até 10x sem juros e ganhe frete grátis a
            partir de R$ 299.
          </p>
          <div className="hero-ficha">
            <span>TAMANHOS&nbsp;&nbsp;P&nbsp;&nbsp;M&nbsp;&nbsp;G&nbsp;&nbsp;GG</span>
            <span>CORES&nbsp;&nbsp;PRATA&nbsp;&nbsp;PRETO&nbsp;&nbsp;AZUL-GELO</span>
          </div>
          <div className="hero-acoes">
            <a className="botao-circular" href="#vitrine" aria-label="Ver a coleção">
              ↗
            </a>
            <div className="hero-preco">
              <span>PUFFER AURORA A PARTIR DE</span>
              <strong>R$ 549,90</strong>
            </div>
            <a className="botao-explorar" href="#vitrine">Explorar catálogo</a>
          </div>
          <div className="hero-miniaturas" aria-hidden="true">
            <figure>
              <img src="https://images.unsplash.com/photo-1544923246-77307dd654cb?auto=format&fit=crop&w=400&q=80" alt="" />
              <figcaption>01</figcaption>
            </figure>
            <figure>
              <img src="https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=400&q=80" alt="" />
              <figcaption>02</figcaption>
            </figure>
            <span className="hero-numeracao">
              01 ——— 20
            </span>
          </div>
          <div className="hero-numeros">
            <div>
              <strong>20 modelos</strong>
              <span>em 5 categorias</span>
            </div>
            <div>
              <strong>4.8 ★</strong>
              <span>avaliação média</span>
            </div>
            <div>
              <strong>10x</strong>
              <span>sem juros</span>
            </div>
          </div>
        </section>

        {/* Ofertas: fileira horizontal de cards com badge */}
        <section className="ofertas" id="promocoes" aria-label="Ofertas da coleção">
          <p className="microtexto">❄️ [ OFERTAS DA COLEÇÃO ÁRTICA ]</p>
          <div className="ofertas-fileira">
            <a className="oferta-card" href="#vitrine">
              <span className="oferta-badge">Até 40% OFF</span>
              <h3>Puffer Aurora em oferta</h3>
              <p>A peça principal da coleção com desconto e até 10x sem juros.</p>
            </a>
            <a className="oferta-card" href="#newsletter">
              <span className="oferta-badge">Cupom VIP</span>
              <h3>BEMVINDO10</h3>
              <p>10% OFF na primeira compra usando o cupom na sacola.</p>
            </a>
            <a className="oferta-card" href="#vitrine">
              <span className="oferta-badge">Frete grátis</span>
              <h3>A partir de R$ 299</h3>
              <p>Monte o outfit completo e não pague frete pra todo o Brasil.</p>
            </a>
            <a
              className="oferta-card"
              href="#mais-vendidos"
              onClick={(evento) => {
                evento.preventDefault();
                clicarMenu({ id: "mais-vendidos", destino: "#mais-vendidos" });
              }}
            >
              <span className="oferta-badge">🔥 Mais vendidos</span>
              <h3>Os queridinhos do frio</h3>
              <p>As peças mais compradas da Coleção Ártica 01.</p>
            </a>
          </div>
        </section>

        {/* Contagem de resultados (ordenação fica em cada seção) */}
        <div className="ferramentas" id="vitrine">
          <p>
            {carregandoCatalogo
              ? ""
              : lojaVazia
                ? "Nenhum produto ainda"
                : `${produtosFiltrados.length} ${produtosFiltrados.length === 1 ? "peça encontrada" : "peças encontradas"}`}
          </p>
          <p className="microtexto" style={{ margin: 0 }}>[ CATÁLOGO COMPLETO ]</p>
        </div>

        {/* Carregando / loja vazia: bloco ártico no lugar da vitrine */}
        {carregandoCatalogo && (
          <section className="vitrine-vazia" aria-live="polite">
            <div className="vazia-icone" aria-hidden="true">❄️</div>
            <h2>Carregando a coleção…</h2>
            <p>Buscando as peças da loja. Se o servidor estiver acordando, pode levar um pouquinho.</p>
          </section>
        )}
        {lojaVazia && (
          <section className="vitrine-vazia" id="mais-vendidos">
            <p className="microtexto">[ COLEÇÃO ÁRTICA 01 ]</p>
            <div className="vazia-icone" aria-hidden="true">🧊</div>
            <h2>Nenhum produto ainda</h2>
            <p>Estamos preparando as peças da nova coleção — volte em breve pra ver as novidades. ❄️</p>
          </section>
        )}

        {/* Mais Vendidos */}
        {!carregandoCatalogo && !lojaVazia && maisVendidos.length > 0 && (
          <section className="secao-categoria" id="mais-vendidos">
            <div className="secao-topo">
              <h2>
                Mais <span className="destaque">Vendidos</span> 🔥
              </h2>
            </div>
            <p>Os queridinhos da Coleção Ártica 01 · {maisVendidos.length} modelos</p>
            <div className="produtos">
              {maisVendidos.map((produto) => (
                <ProductCard key={produto.id} produto={produto} aoAbrir={abrirProduto} />
              ))}
            </div>
          </section>
        )}

        {/* Vitrine por categoria, com seletores em cada seção */}
        {!carregandoCatalogo && !lojaVazia && categoriasVisiveis.map((categoria) => {
          const daCategoria = produtosFiltrados.filter((p) => p.categoria === categoria.id);
          if (daCategoria.length === 0) return null;
          const filtroTamanho = tamanhosFiltro[categoria.id] ?? "todos";
          const itens = daCategoria
            .filter((p) => filtroTamanho === "todos" || p.tamanhos.includes(filtroTamanho))
            .sort(ORDENACOES[ordenacao]);
          return (
            <section className="secao-categoria" key={categoria.id} id={`cat-${categoria.id}`}>
              <div className="secao-topo">
                <h2>{categoria.nome}</h2>
                <SeletoresSecao
                  categoria={categoria}
                  ordenacao={ordenacao}
                  aoOrdenar={setOrdenacao}
                  filtroTamanho={filtroTamanho}
                  aoFiltrarTamanho={(id, valor) =>
                    setTamanhosFiltro((atual) => ({ ...atual, [id]: valor }))
                  }
                />
              </div>
              <p>
                {categoria.descricao} · {itens.length}{" "}
                {itens.length === 1 ? "modelo" : "modelos"}
              </p>
              {itens.length > 0 ? (
                <div className={categoria.id === "tenis" ? "produtos fileira-tenis" : "produtos"}>
                  {itens.map((produto) => (
                    <ProductCard key={produto.id} produto={produto} aoAbrir={abrirProduto} />
                  ))}
                </div>
              ) : (
                <p className="sem-resultado">Nenhuma peça no tamanho {filtroTamanho} 😕</p>
              )}
            </section>
          );
        })}
        {!carregandoCatalogo && !lojaVazia && produtosFiltrados.length === 0 && (
          <p className="sem-resultado">
            Nenhuma peça encontrada 😕 Tente outro termo ou categoria.
          </p>
        )}

        {/* FEEDBACK: depoimentos de clientes */}
        <section className="feedback" id="feedback" aria-label="Depoimentos de clientes">
          <p className="microtexto">[ QUEM JÁ COMPROU ]</p>
          <h2>
            FEED<span className="destaque">BACK</span> ⭐
          </h2>
          <div className="feedback-grade">
            {DEPOIMENTOS.map((depoimento) => (
              <figure className="depoimento" key={depoimento.nome}>
                <p className="estrelas" aria-label="5 de 5 estrelas">★★★★★</p>
                <blockquote>"{depoimento.texto}"</blockquote>
                <figcaption>
                  {depoimento.nome} <span>{depoimento.detalhe}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Slogan com montanha nevada */}
        <section className="slogan-montanha">
          <p className="microtexto">[ NORDZ NASCEU NO FRIO, NÃO NA TENDÊNCIA ]</p>
          <p className="grafite" aria-hidden="true">NORDZ</p>
          <h2>
            FEITA PRO FRIO
            <br />
            FEITA PRA ALTURA
            <br />
            FEITA PRA DURAR
          </h2>
          <p className="microtexto slogan-direita">[ PRA QUEM SOBE, NÃO PRA MULTIDÃO ]</p>
          <p className="codigo-barras" aria-hidden="true">||||| || |||||| | ||| |||| ||</p>
        </section>

        {/* Vantagens */}
        <section className="vantagens" aria-label="Vantagens da loja">
          <article className="vantagem">
            <div className="icone">🚚</div>
            <h3>Frete grátis</h3>
            <p>Em compras a partir de R$ 299 para todo o Brasil.</p>
          </article>
          <article className="vantagem">
            <div className="icone">💳</div>
            <h3>Até 10x sem juros</h3>
            <p>Parcele no cartão ou pague no Pix com desconto no cupom.</p>
          </article>
          <article className="vantagem">
            <div className="icone">↩️</div>
            <h3>Troca fácil</h3>
            <p>Troque o tamanho em até 30 dias, sem custo.</p>
          </article>
          <article className="vantagem">
            <div className="icone">🛡️</div>
            <h3>Compra garantida</h3>
            <p>Seu pedido protegido do clique até a entrega.</p>
          </article>
        </section>

        {/* Newsletter */}
        <section className="newsletter" id="newsletter">
          <h2>10% OFF na primeira compra</h2>
          <p>Entre pra lista da NORDZ e receba drops, reposições e o cupom de boas-vindas.</p>
          <form
            onSubmit={async (evento) => {
              evento.preventDefault();
              if (enviandoNewsletter) return;
              setEnviandoNewsletter(true);
              // Com o backend ligado, o e-mail fica salvo nele.
              // 60s: backend dormindo (Render) — com 2,5s o e-mail se
              // perdia e a tela agradecia do mesmo jeito.
              try {
                const resposta = await fetch(`${URL_BACKEND}/api/newsletter`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email: emailNewsletter.trim() }),
                  signal: AbortSignal.timeout(60_000),
                });
                if (!resposta.ok) {
                  const corpo = await resposta.json().catch(() => ({}));
                  setMensagemNewsletter(corpo.erro || "Não consegui salvar seu e-mail — tente de novo.");
                  return;
                }
              } catch { /* modo demonstração: segue sem salvar */ }
              finally { setEnviandoNewsletter(false); }
              setMensagemNewsletter(
                "Obrigado! Seu cupom de 10% OFF é BEMVINDO10 — use na sacola. 🎉"
              );
              setEmailNewsletter("");
            }}
          >
            <input
              type="email"
              placeholder="Seu melhor e-mail"
              required
              aria-label="Seu e-mail"
              value={emailNewsletter}
              onChange={(evento) => setEmailNewsletter(evento.target.value)}
            />
            <button type="submit" disabled={enviandoNewsletter}>
              {enviandoNewsletter ? "Enviando…" : "Quero o cupom"}
            </button>
          </form>
          <p id="mensagem-newsletter" role="status">
            {mensagemNewsletter}
          </p>
        </section>
      </main>

      {/* Rodapé em 4 colunas */}
      <footer>
        <div className="rodape-grade">
          <div>
            <h3 className="logo-rodape">
              NORDZ<span>.</span>
            </h3>
            <p>Streetwear de inverno: puffers, fleece e tecido técnico. Feita pro frio, feita pra durar.</p>
          </div>
          <div>
            <h3>Categorias</h3>
            <ul>
              {obterCategorias().map((categoria) => (
                <li key={categoria.id}>
                  <a
                    href={`#cat-${categoria.id}`}
                    onClick={(evento) => {
                      evento.preventDefault();
                      clicarMenu({ id: categoria.id, destino: `#cat-${categoria.id}` });
                    }}
                  >
                    {categoria.nome}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Atendimento</h3>
            <ul>
              <li><a href="#feedback">Ajuda / FAQ</a></li>
              <li><a href="#feedback">Trocas e devoluções</a></li>
              <li><a href="#vitrine">Guia de medidas</a></li>
              <li>
                <a
                  href="#rastreio"
                  onClick={(evento) => {
                    evento.preventDefault();
                    abrirRastreio();
                  }}
                >
                  🚚 Rastrear pedido
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3>Comunidade</h3>
            <ul>
              <li><a href="#inicio">Instagram</a></li>
              <li><a href="#inicio">WhatsApp</a></li>
              <li>Pix · Cartão em até 10x</li>
              <li>Cupom BEMVINDO10</li>
            </ul>
          </div>
        </div>
        <div className="rodape-final">
          NORDZ © 2026 — Coleção Ártica 01 — loja de exemplo em React + Vite.
        </div>
      </footer>

      {/* Fundo escuro compartilhado */}
      <div
        className={`fundo-escuro ${fundoAberto ? "aberto" : ""}`}
        onClick={() => {
          setCarrinhoAberto(false);
          setProdutoAberto(null);
          if (!checkoutEnviando) setCheckoutAberto(false);
          setRastreioInicial(null);
        }}
      />

      {/* Detalhe do produto */}
      <ProductModal
        produto={produtoAberto}
        aoFechar={() => setProdutoAberto(null)}
        aoAbrirOutro={abrirProduto}
      />

      {/* Checkout em etapas + confirmação */}
      <CheckoutModal
        aberto={checkoutAberto}
        aoFechar={() => setCheckoutAberto(false)}
        aoMudarEnviando={setCheckoutEnviando}
        aoAcompanharEntrega={(inicial) => {
          setCheckoutAberto(false);
          abrirRastreio(inicial);
        }}
      />

      {/* Rastreio de entrega (topo, rodapé e confirmação do checkout) */}
      <RastreioModal
        key={rastreioInicial?.chave ?? "rastreio-fechado"}
        aberto={Boolean(rastreioInicial)}
        inicial={rastreioInicial}
        aoFechar={() => setRastreioInicial(null)}
      />

      {/* Sacola lateral (Shopping Bag) */}
      <CartDrawer aoFinalizar={finalizarCompra} />

      {/* Aviso rápido: some sozinho em 3s; tocar nele fecha na hora */}
      <div
        className={`toast ${toastVisivel ? "mostrar" : ""}`}
        role="status"
        aria-hidden={!toastVisivel}
        onClick={fecharToast}
      >
        {toast}
      </div>
    </>
  );
}
