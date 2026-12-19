// NORDZ em React — a mesma loja da versão HTML, organizada em componentes.
// Layout misturado: estrutura tipo catálogo em página única (menu em pílula,
// hero com círculo, ofertas, FEEDBACK) com a identidade ártica azul.
// Hooks usados: useState (estado), useEffect (efeitos), useMemo (cálculos).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import ContaModal, {
  lerSessaoConta,
  limparSessaoConta,
  primeiroNome,
  salvarSessaoConta,
} from "./components/ContaModal.jsx";
import { abrirProdutoNovaAba } from "./utils/abrirProduto.js";
import FavoritosModal from "./components/FavoritosModal.jsx";
import {
  buscarFavoritosApi,
  enviarFavoritosApi,
  lerFavoritosLocais,
  salvarFavoritosLocais,
  unirFavoritos,
} from "./utils/favoritos.js";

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
  // Conta do cliente: sessão salva no navegador (localStorage
  // "nordz-conta") e abertura do modal (null = fechado; objeto =
  // aba inicial + contexto, remontando a cada abertura).
  const [sessaoConta, setSessaoConta] = useState(lerSessaoConta);
  const [contaInicial, setContaInicial] = useState(null);
  const [contaEnviando, setContaEnviando] = useState(false);
  // Favoritos: ids salvos no aparelho (nordz-favoritos); logado,
  // sincroniza com a conta (merge no login, PUT a cada mudança).
  const [favoritos, setFavoritos] = useState(lerFavoritosLocais);
  const [favoritosAberto, setFavoritosAberto] = useState(false);
  const favoritosRef = useRef(favoritos);
  favoritosRef.current = favoritos;
  const favoritosSyncRef = useRef(0); // ignora resposta de sync antigo
  const elementoAnteriorContaRef = useRef(null); // foco volta pra quem abriu

  const fecharConta = useCallback(() => {
    if (!contaInicial) return; // Esc/fundo de outro modal não mexe no foco
    setContaInicial(null);
    // Devolve o foco pra quem abriu (botão do topo, em geral);
    // se ele já saiu da tela (ex.: confirmação do checkout), vai pro topo.
    requestAnimationFrame(() => {
      const anterior = elementoAnteriorContaRef.current;
      if (anterior?.isConnected) anterior.focus?.();
      else document.getElementById("botao-entrar")?.focus();
    });
  }, [contaInicial]);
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
    // Cache no aparelho: vitrine abre na hora, API atualiza atrás
    try {
      const cache = JSON.parse(localStorage.getItem("nordz-cache-produtos") || "null");
      if (Array.isArray(cache?.produtos)) {
        definirCatalogo(cache.produtos);
        setFonteCatalogo("api");
        setVersaoCatalogo((v) => v + 1);
      }
    } catch { /* cache quebrado: segue pro carregando */ }
    if (navigator.connection?.saveData || (navigator.hardwareConcurrency || 8) <= 4) {
      document.body.classList.add("aparelho-fraco");
    }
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
        try {
          localStorage.setItem("nordz-cache-produtos",
            JSON.stringify({ quando: Date.now(), produtos: produtosApi }));
        } catch { /* sem espaço: só não cacheia */ }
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

  // Sessão salva de uma visita anterior: confere no servidor
  // (GET /api/conta/me) e atualiza nome/e-mail do topo. Só o 401
  // derruba a sessão — backend fora do ar (ou ainda sem a rota)
  // não desloga ninguém à toa.
  const tokenSalvoRef = useRef(sessaoConta?.token);
  useEffect(() => {
    const token = tokenSalvoRef.current;
    if (!token) return undefined;
    let ativo = true;
    (async () => {
      try {
        const resposta = await fetch(`${URL_BACKEND}/api/conta/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(60_000),
        });
        if (!ativo) return;
        if (resposta.status === 401) {
          limparSessaoConta();
          setSessaoConta((atual) => (atual?.token === token ? null : atual));
          return;
        }
        if (!resposta.ok) return;
        const corpo = await resposta.json().catch(() => ({}));
        if (!ativo || !corpo?.usuario?.nome || !corpo?.usuario?.email) return;
        setSessaoConta((atual) => {
          if (atual?.token !== token) return atual;
          const atualizada = { token, usuario: corpo.usuario };
          salvarSessaoConta(atualizada);
          return atualizada;
        });
      } catch { /* servidor acordando/fora do ar: mantém a sessão */ }
    })();
    return () => { ativo = false; };
  }, []);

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
      setFavoritosAberto(false);
      if (!checkoutEnviando) setCheckoutAberto(false);
      setCarrinhoAberto(false);
      setRastreioInicial(null);
      if (!contaEnviando) fecharConta();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [setCarrinhoAberto, checkoutEnviando, contaEnviando, fecharConta]);

  // Com modal/sacola/checkout/rastreio aberto, a página atrás não rola
  useEffect(() => {
    const aberto = carrinhoAberto || produtoAberto || checkoutAberto || rastreioInicial || contaInicial || favoritosAberto;
    if (!aberto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [carrinhoAberto, produtoAberto, checkoutAberto, rastreioInicial, contaInicial, favoritosAberto]);

  // Entrada suave ao rolar: revela seções/cards quando entram na tela
  // (inclusive os desenhados depois). Movimento reduzido = mostra tudo.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (!("IntersectionObserver" in window)) return undefined;
    const seletor =
      ".ofertas, .secao-categoria, .feedback, .slogan-montanha, " +
      ".vantagens, .newsletter, .produto, .oferta-card, .depoimento, .vantagem";
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.classList.add("visivel");
          observador.unobserve(entrada.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    const preparar = (raiz) => {
      const alvos = [];
      if (raiz.nodeType === 1 && raiz.matches(seletor)) alvos.push(raiz);
      if (raiz.querySelectorAll) alvos.push(...raiz.querySelectorAll(seletor));
      for (const alvo of alvos) {
        if (alvo.classList.contains("revelar")) continue;
        alvo.classList.add("revelar");
        observador.observe(alvo);
      }
    };
    // Performance: pausa animações com a aba oculta e as do hero
    // quando ele sai da tela (nada animando à toa no celular).
    const aoMudarVisibilidade = () =>
      document.body.classList.toggle("aba-oculta", document.hidden);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    const heroEl = document.querySelector(".hero");
    const observadorHero = heroEl
      ? new IntersectionObserver(([e]) =>
          document.body.classList.toggle("hero-fora", !e.isIntersecting))
      : null;
    if (heroEl && observadorHero) observadorHero.observe(heroEl);
    preparar(document);
    const mutacoes = new MutationObserver((lista) => {
      for (const m of lista) for (const no of m.addedNodes) preparar(no);
    });
    mutacoes.observe(document.body, { childList: true, subtree: true });
    return () => {
      observador.disconnect(); mutacoes.disconnect();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      if (observadorHero) observadorHero.disconnect();
    };
  }, []);

  // Contador da BAG pulsa quando entra item novo
  const itensAntesRef = useRef(totalItens);
  useEffect(() => {
    if (totalItens > itensAntesRef.current) {
      for (const id of ["contador-sacola", "botao-sacola"]) {
        const el = document.getElementById(id);
        if (!el) continue;
        el.classList.remove("pulso");
        void el.offsetWidth; // reinicia a animação
        el.classList.add("pulso");
      }
    }
    itensAntesRef.current = totalItens;
  }, [totalItens]);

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
  const lojaVazia = fonteCatalogo !== "carregando" && obterProdutos().length === 0;
  // Hero não mostra número do catálogo de exemplo enquanto a API
  // não responde (era "20 modelos / a partir de R$ 69,90" piscando)
  const heroSemCatalogo = carregandoCatalogo || obterProdutos().length === 0;
  const produtosHero = obterProdutos();
  const categoriasComProduto = new Set(produtosHero.map((p) => p.categoria)).size;
  const menorPrecoHero = produtosHero.length
    ? Math.min(...produtosHero.map((p) => p.preco))
    : 0;
  const totalAvaliacoesHero = produtosHero.reduce(
    (soma, p) => soma + (p.avaliacoes ?? 0),
    0
  );
  const maiorDescontoHero = produtosHero.reduce(
    (maior, p) => Math.max(maior, descontoPct(p)),
    0
  );
  const mediaAvaliacoesHero = totalAvaliacoesHero
    ? produtosHero.reduce(
        (soma, p) => soma + (p.avaliacao ?? 0) * (p.avaliacoes ?? 0),
        0
      ) / totalAvaliacoesHero
    : 0;

  const fundoAberto = carrinhoAberto || produtoAberto || checkoutAberto || rastreioInicial || contaInicial || favoritosAberto;

  // Abre o rastreio (topo/rodapé: formulário vazio; confirmação do
  // checkout: preenchido e, se salvo no servidor, já consultando).
  // A chave remonta o modal a cada abertura, sem estado velho.
  const abrirRastreio = (inicial = {}) =>
    setRastreioInicial({
      numero: "", contato: "", consultar: false, demonstracao: false,
      ...inicial, chave: Date.now() + Math.random(),
    });

  // ----- Conta do cliente -----
  const abrirConta = (inicial = {}) => {
    elementoAnteriorContaRef.current = document.activeElement;
    setContaInicial({
      modo: sessaoConta ? "pedidos" : "entrar",
      semLogin: false,
      aviso: "",
      ...inicial,
      chave: Date.now() + Math.random(),
    });
  };


  const entrarConta = (sessao, { criada } = {}) => {
    salvarSessaoConta(sessao);
    setSessaoConta(sessao);
    mostrarToast(
      criada
        ? `🎉 Conta criada! Bem-vindo(a) à NORDZ, ${primeiroNome(sessao.usuario)}!`
        : `👋 Bem-vindo(a) de volta, ${primeiroNome(sessao.usuario)}!`
    );
  };

  const sairConta = () => {
    limparSessaoConta();
    setSessaoConta(null);
    fecharConta();
    mostrarToast("👋 Você saiu da sua conta. Até logo!");
  };

  // 401 em qualquer chamada da conta: limpa a sessão sem fechar o
  // modal (ele mesmo mostra "sessão expirou" e volta pro login).
  const sessaoContaExpirou = useCallback(() => {
    limparSessaoConta();
    setSessaoConta(null);
  }, []);

  // ----- Favoritos -----
  const aplicarFavoritos = useCallback((ids) => {
    setFavoritos(ids);
    salvarFavoritosLocais(ids);
  }, []);

  // Sobe a lista pra conta (logado). Falha de rede não apaga nada:
  // a lista do aparelho continua valendo e o próximo login junta.
  const sincronizarFavoritos = useCallback(async (ids, token) => {
    if (!token) return;
    const minhaSync = ++favoritosSyncRef.current;
    const resultado = await enviarFavoritosApi(token, ids);
    if (minhaSync !== favoritosSyncRef.current) return;
    if (resultado?.sessaoExpirada) {
      sessaoContaExpirou();
      mostrarToast("⚠️ Sua sessão expirou — seus favoritos ficaram salvos neste aparelho.");
      return;
    }
    // Servidor confirmou (pode ter tirado id que não existe mais)
    if (resultado?.ids) aplicarFavoritos(resultado.ids);
  }, [aplicarFavoritos, sessaoContaExpirou, mostrarToast]);

  const alternarFavorito = useCallback((produto) => {
    const atual = favoritosRef.current;
    const existe = atual.some((id) => String(id) === String(produto.id));
    const novos = existe
      ? atual.filter((id) => String(id) !== String(produto.id))
      : [...atual, produto.id];
    aplicarFavoritos(novos);
    mostrarToast(existe
      ? `💔 ${produto.nome} saiu dos favoritos.`
      : `❤️ ${produto.nome} entrou nos favoritos!`);
    sincronizarFavoritos(novos, sessaoConta?.token);
  }, [aplicarFavoritos, sincronizarFavoritos, sessaoConta?.token, mostrarToast]);

  const removerFavorito = useCallback((produto) => {
    const novos = favoritosRef.current.filter(
      (id) => String(id) !== String(produto.id)
    );
    aplicarFavoritos(novos);
    mostrarToast(`💔 ${produto.nome} saiu dos favoritos.`);
    sincronizarFavoritos(novos, sessaoConta?.token);
  }, [aplicarFavoritos, sincronizarFavoritos, sessaoConta?.token, mostrarToast]);

  const ehFavorito = useCallback(
    (id) => favoritos.some((fav) => String(fav) === String(id)),
    [favoritos]
  );

  // Login (ou sessão restaurada): junta favoritos do aparelho com
  // os da conta e sobe o resultado — ninguém perde coração. 🎯
  const tokenFavoritosRef = useRef(null);
  useEffect(() => {
    const token = sessaoConta?.token;
    if (!token) {
      tokenFavoritosRef.current = null;
      return undefined;
    }
    if (tokenFavoritosRef.current === token) return undefined;
    tokenFavoritosRef.current = token;
    let ativo = true;
    (async () => {
      const busca = await buscarFavoritosApi(token);
      if (!ativo) return;
      if (busca?.sessaoExpirada) {
        sessaoContaExpirou();
        return;
      }
      if (!busca) return; // servidor fora/acordando: fica a lista local
      const unidos = unirFavoritos(favoritosRef.current, busca.ids);
      aplicarFavoritos(unidos);
      if (JSON.stringify(unidos) !== JSON.stringify(busca.ids)) {
        sincronizarFavoritos(unidos, token);
      }
    })();
    return () => { ativo = false; };
  }, [sessaoConta?.token, aplicarFavoritos, sincronizarFavoritos, sessaoContaExpirou]);

  // "Acompanhar entrega" (topo/rodapé): logado vai direto pros
  // pedidos; deslogado entra primeiro, com a opção discreta de
  // consultar sem login (rastreio por código, como antes).
  const acompanharEntrega = () => {
    if (sessaoConta) {
      abrirConta({ modo: "pedidos" });
      return;
    }
    abrirConta({
      modo: "entrar",
      semLogin: true,
      aviso: "🚚 Entre na sua conta pra ver seus pedidos e acompanhar a entrega — ou consulte um pedido sem login, logo abaixo.",
    });
  };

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
          {maiorDescontoHero > 0 ? (
            <>Coleção Ártica: até <strong>{maiorDescontoHero}% OFF</strong> + cupom BEMVINDO10</>
          ) : (
            <>Coleção Ártica ❄️ + cupom BEMVINDO10 na primeira compra</>
          )}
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
            {/* Favoritos: coração + contador (celular: só ícone e número) */}
            <button
              type="button"
              id="botao-favoritos"
              aria-label={`Meus favoritos (${favoritos.length} ${favoritos.length === 1 ? "peça" : "peças"})`}
              title="Meus favoritos"
              onClick={() => setFavoritosAberto(true)}
            >
              <span aria-hidden="true">{favoritos.length > 0 ? "❤️" : "🤍"}</span>
              <span className="botao-favoritos-texto">Favoritos</span>
              <span
                key={favoritos.length}
                className="contador-favoritos"
                aria-hidden="true"
              >
                {favoritos.length}
              </span>
            </button>
            {/* Conta: deslogado "👤 Entrar"; logado, o primeiro nome.
                No celular fica só o 👤 (aria-label conta a história). */}
            <button
              type="button"
              id="botao-entrar"
              className={sessaoConta ? "logado" : ""}
              aria-label={
                sessaoConta
                  ? `Conta de ${primeiroNome(sessaoConta.usuario)} — meus pedidos`
                  : "Entrar ou criar conta"
              }
              title={sessaoConta ? "Meus pedidos" : "Entrar ou criar conta"}
              onClick={() => abrirConta()}
            >
              <span aria-hidden="true">👤</span>
              <span className="botao-entrar-texto">
                {sessaoConta ? primeiroNome(sessaoConta.usuario) : "Entrar"}
              </span>
            </button>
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
              onClick={acompanharEntrega}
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
            Streetwear de inverno, feita pro frio e feita pra rua — parcele em
            até 10x sem juros e ganhe frete grátis a partir de R$ 299.
          </p>
          <div className="hero-ficha">
            <span>STREETWEAR&nbsp;&nbsp;DE&nbsp;&nbsp;INVERNO</span>
            <span>CORES&nbsp;&nbsp;PRATA&nbsp;&nbsp;PRETO&nbsp;&nbsp;AZUL-GELO</span>
          </div>
          <div className="hero-acoes">
            <a className="botao-circular" href="#vitrine" aria-label="Ver a coleção">
              ↗
            </a>
            <div className="hero-preco">
              <span>{heroSemCatalogo ? "NOVA COLEÇÃO" : "PEÇAS A PARTIR DE"}</span>
              <strong>{heroSemCatalogo ? "em breve ❄️" : formatarPreco(menorPrecoHero)}</strong>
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
              {heroSemCatalogo ? "01 ———" : `01 ——— ${obterProdutos().length}`}
            </span>
          </div>
          <div className="hero-numeros">
            <div>
              <strong>
                {heroSemCatalogo
                  ? "Nova coleção"
                  : `${obterProdutos().length} ${obterProdutos().length === 1 ? "modelo" : "modelos"}`}
              </strong>
              <span>
                {heroSemCatalogo
                  ? "em breve"
                  : `em ${categoriasComProduto} ${categoriasComProduto === 1 ? "categoria" : "categorias"}`}
              </span>
            </div>
            <div>
              <strong>
                {!carregandoCatalogo && totalAvaliacoesHero
                  ? `${mediaAvaliacoesHero.toFixed(1).replace(".", ",")} ★`
                  : "Novo ❄️"}
              </strong>
              <span>{!carregandoCatalogo && totalAvaliacoesHero ? "avaliação média" : "coleção nova"}</span>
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
              <span className="oferta-badge">
                {maiorDescontoHero > 0 ? `Até ${maiorDescontoHero}% OFF` : "Coleção Ártica"}
              </span>
              <h3>Ofertas da coleção</h3>
              <p>Peças selecionadas com desconto e até 10x sem juros.</p>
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
                <ProductCard
                  key={produto.id}
                  produto={produto}
                  aoAbrir={abrirProduto}
                  favorito={ehFavorito(produto.id)}
                  aoAlternarFavorito={alternarFavorito}
                />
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
                    <ProductCard
                  key={produto.id}
                  produto={produto}
                  aoAbrir={abrirProduto}
                  favorito={ehFavorito(produto.id)}
                  aoAlternarFavorito={alternarFavorito}
                />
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
                    acompanharEntrega();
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
          setFavoritosAberto(false);
          setProdutoAberto(null);
          if (!checkoutEnviando) setCheckoutAberto(false);
          setRastreioInicial(null);
          if (!contaEnviando) fecharConta();
        }}
      />

      {/* Detalhe do produto */}
      <ProductModal
        produto={produtoAberto}
        aoFechar={() => setProdutoAberto(null)}
        aoAbrirOutro={abrirProduto}
        favorito={produtoAberto ? ehFavorito(produtoAberto.id) : false}
        aoAlternarFavorito={alternarFavorito}
        sessaoConta={sessaoConta}
        mostrarToast={mostrarToast}
      />

      {/* Checkout em etapas + confirmação */}
      <CheckoutModal
        aberto={checkoutAberto}
        aoFechar={() => setCheckoutAberto(false)}
        aoMudarEnviando={setCheckoutEnviando}
        contaSessao={sessaoConta}
        aoSessaoExpirada={sessaoContaExpirou}
        aoAcompanharEntrega={(inicial) => {
          setCheckoutAberto(false);
          // Logado e pedido salvo: Meus pedidos (já com a linha do
          // tempo). Deslogado ou demonstração: rastreio por código.
          if (sessaoConta && !inicial.demonstracao) abrirConta({ modo: "pedidos" });
          else abrirRastreio(inicial);
        }}
      />

      {/* Conta do cliente: entrar/criar conta e meus pedidos */}
      <ContaModal
        key={contaInicial?.chave ?? "conta-fechada"}
        aberto={Boolean(contaInicial)}
        inicial={contaInicial}
        sessao={sessaoConta}
        aoFechar={fecharConta}
        aoEntrar={entrarConta}
        aoSair={sairConta}
        aoSessaoExpirada={sessaoContaExpirou}
        aoMudarEnviando={setContaEnviando}
        aoConsultarSemLogin={() => {
          setContaInicial(null);
          abrirRastreio();
        }}
      />

      {/* Rastreio de entrega (topo, rodapé e confirmação do checkout) */}
      <RastreioModal
        key={rastreioInicial?.chave ?? "rastreio-fechado"}
        aberto={Boolean(rastreioInicial)}
        inicial={rastreioInicial}
        aoFechar={() => setRastreioInicial(null)}
      />

      {/* Favoritos (coração no topo) */}
      <FavoritosModal
        aberto={favoritosAberto}
        favoritos={favoritos}
        carregandoCatalogo={carregandoCatalogo}
        aoFechar={() => setFavoritosAberto(false)}
        aoAbrirProduto={(produto) => {
          setFavoritosAberto(false);
          abrirProduto(produto);
        }}
        aoRemover={removerFavorito}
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
