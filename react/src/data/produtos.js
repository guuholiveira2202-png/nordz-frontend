// Dados da NORDZ (Coleção Ártica 01). O catálogo de verdade vem da
// API (os 10 produtos da semente do backend, cadastrados no ADM);
// aqui ficam só as categorias conhecidas e os helpers da vitrine.

// ============================================================
// CONFIGURAÇÃO: endereço do backend (produtos, pedidos, cupons).
// Local: http://localhost:3333
// Depois de publicar o backend (Render/Railway), troque pela
// URL pública, ex.: "https://nordz-backend.onrender.com"
// Se o backend estiver desligado, a loja mostra o último catálogo
// salvo no aparelho (cache) ou a vitrine vazia genérica — nunca um
// catálogo de exemplo anunciando produto que não existe.
// ============================================================
export const URL_BACKEND = ["localhost","127.0.0.1"].includes(location.hostname) ? "http://localhost:3333" : "https://nordz-backend.onrender.com";

// Categorias conhecidas (nome/descrição bonitos e ordem do menu).
// Só aparecem as que têm produto no catálogo da API.
const CATEGORIAS_LOCAIS = [
      { id: "jaquetas", nome: "Jaquetas", descricao: "Jaquetas pra encarar o frio de verdade." },
      { id: "moletons", nome: "Moletons", descricao: "Moletons pesados, camada base do outfit." },
      { id: "calcas", nome: "Calças", descricao: "Calças com modelagem street." },
      { id: "tenis", nome: "Tênis", descricao: "Sneakers street pra fechar o outfit — arraste para o lado →" },
      { id: "acessorios", nome: "Acessórios", descricao: "Acessórios pra fechar o visual ártico." },
    ];

// Sem catálogo local de exemplo: a vitrine nasce vazia (ou com o
// cache do aparelho, abaixo) e o App troca pelo catálogo da API
// via definirCatalogo() — é assim que as roupas cadastradas no ADM
// aparecem na loja, e o hero conta/preço saem desse catálogo real.
const PRODUTOS_LOCAIS = [];

export const FRETE_GRATIS_A_PARTIR_DE = 299;
export const FRETE_PADRAO = 19.9;
// Cupom do modo demonstração (sem backend). Com backend ligado,
// quem valida é a API — e o desconto pode ser outro percentual.
export const CUPONS_LOCAIS = { BEMVINDO10: 10 }; // código -> % OFF
export const CHAVE_SACOLA = "nordz-sacola";

// ---------- Fotos do produto (galeria) ----------
// A API pode mandar `imagens: string[]` (máx. 8, a primeira é a capa)
// além de `imagem` (= capa). Produto antigo/demo só tem `imagem`.
// Só entram URLs http(s):// ou caminhos /... (upload do ADM, ex.:
// /uploads/foto.jpg) — qualquer outra coisa (javascript:, data:,
// texto solto) é descartada pra não quebrar a vitrine nem virar XSS.
export const MAX_IMAGENS_PRODUTO = 8;

const fotoValida = (valor) => {
  if (typeof valor !== "string") return null;
  const url = valor.trim();
  if (!url || /\s/.test(url)) return null;
  if (/^https?:\/\//i.test(url)) return url;
  // Caminho do backend; "//host/..." é URL de outro site disfarçada
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return null;
};

// Lista de fotos saneada: válidas, sem repetir, no máximo 8.
// Sem `imagens` utilizável, cai pra [imagem]; sem nenhuma, [].
export const normalizarImagens = (imagens, imagem) => {
  const lista = [...new Set(
    (Array.isArray(imagens) ? imagens : []).map(fotoValida).filter(Boolean)
  )].slice(0, MAX_IMAGENS_PRODUTO);
  if (lista.length > 0) return lista;
  const capa = fotoValida(imagem);
  return capa ? [capa] : [];
};

// Fotos de qualquer produto (API, cache antigo ou demo), já saneadas.
// A primeira é sempre a capa.
export const imagensDoProduto = (produto) =>
  normalizarImagens(produto?.imagens, produto?.imagem);

// ---------- Catálogo atual (local ou vindo da API) ----------
let produtosAtuais = PRODUTOS_LOCAIS;
let categoriasAtuais = []; // só categoria com produto de verdade

export const obterProdutos = () => produtosAtuais;
export const obterCategorias = () => categoriasAtuais;

// Troca o catálogo pelos produtos da API. Só entram as categorias
// que têm produto de verdade (menu/rodapé não mostram categoria
// vazia) e cada produto é saneado: campo faltando/tipo errado no
// banco não pode derrubar a vitrine (ex.: avaliacao undefined quebrava
// o card inteiro no toFixed).
export const definirCatalogo = (produtosApi) => {
  const numero = (valor, padrao = 0) =>
    Number.isFinite(Number(valor)) ? Number(valor) : padrao;
  produtosAtuais = (Array.isArray(produtosApi) ? produtosApi : []).map((p) => {
    const preco = Math.max(0, numero(p?.preco));
    const precoAntigo = numero(p?.precoAntigo);
    const tamanhos = [...new Set(
      (Array.isArray(p?.tamanhos) ? p.tamanhos : []).map((t) => String(t).trim()).filter(Boolean)
    )];
    const estoque = p?.estoque && typeof p.estoque === "object" && !Array.isArray(p.estoque)
      ? Object.fromEntries(tamanhos.map((t) => [t, Math.max(0, Math.trunc(numero(p.estoque[t])))]))
      : {}; // API sem estoque = esgotado (o backend recusa o pedido)
    // Galeria: `imagens` saneada (máx. 8) e `imagem` sempre = capa
    // (primeira da lista). Vale também pro cache do aparelho, que
    // guarda o produto bruto da API e relê por aqui ao abrir.
    const imagens = normalizarImagens(p?.imagens, p?.imagem);
    return {
      ...p,
      id: numero(p?.id, p?.id),
      nome: String(p?.nome ?? "Produto"),
      categoria: String(p?.categoria ?? ""),
      preco,
      precoAntigo: precoAntigo > preco ? precoAntigo : null,
      avaliacao: Math.min(5, Math.max(0, numero(p?.avaliacao, 5))),
      avaliacoes: Math.max(0, Math.trunc(numero(p?.avaliacoes))),
      tamanhos,
      estoque,
      descricao: String(p?.descricao ?? ""),
      imagem: imagens[0] ?? "",
      imagens,
      novo: Boolean(p?.novo),
    };
  });
  const conhecidas = new Map(CATEGORIAS_LOCAIS.map((c) => [c.id, c]));
  const presentes = new Map();
  for (const produto of produtosAtuais) {
    if (!produto.categoria || presentes.has(produto.categoria)) continue;
    presentes.set(produto.categoria, conhecidas.get(produto.categoria) ?? {
      id: produto.categoria,
      nome: produto.categoria.charAt(0).toUpperCase() + produto.categoria.slice(1),
      descricao: "Novidades da loja.",
    });
  }
  // Mantém a ordem conhecida (jaquetas, moletons…) e as novas no fim
  categoriasAtuais = [
    ...CATEGORIAS_LOCAIS.filter((c) => presentes.has(c.id)),
    ...[...presentes.values()].filter((c) => !conhecidas.has(c.id)),
  ];
};

// Cache do aparelho (último catálogo da API): hidrata já na carga
// do módulo, antes da sacola/favoritos lerem os ids salvos — assim
// nada salvo é descartado enquanto a API não responde. O App
// continua buscando a API e atualizando por cima.
try {
  const cache = JSON.parse(localStorage.getItem("nordz-cache-produtos") ?? "null");
  if (Array.isArray(cache?.produtos) && cache.produtos.length > 0) {
    definirCatalogo(cache.produtos);
  }
} catch { /* sem cache/localStorage: vitrine vazia até a API responder */ }

// Estoque por tamanho: vem da API (sem estoque = esgotado).
export const tamanhoEsgotado = (produto, tamanho) =>
  Boolean(produto.estoque) && (produto.estoque[tamanho] ?? 0) <= 0;
export const produtoEsgotado = (produto) =>
  produto.tamanhos.length === 0 ||
  produto.tamanhos.every((t) => tamanhoEsgotado(produto, t));
// Tamanho padrão do card/modal, já pulando tamanho esgotado
export const tamanhoPadrao = (produto) => {
  const preferido = produto.tamanhos.includes("41")
    ? "41"
    : produto.tamanhos.includes("M")
      ? "M"
      : produto.tamanhos[0];
  return tamanhoEsgotado(produto, preferido)
    ? (produto.tamanhos.find((t) => !tamanhoEsgotado(produto, t)) ?? preferido)
    : preferido;
};
// Foto enviada pelo ADM vem como /uploads/... — completa com o backend
export const urlFoto = (imagem) =>
  typeof imagem === "string" && imagem.startsWith("/")
    ? `${URL_BACKEND}${imagem}`
    : (typeof imagem === "string" ? imagem : "");

// ---------- Funções de apoio (helpers) ----------
export const formatarPreco = (valor) =>
  (Number(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const produtoPorId = (id) => produtosAtuais.find((p) => p.id === id);

export const nomeCategoria = (id) =>
  categoriasAtuais.find((c) => c.id === id)?.nome ?? id;

export const descontoPct = ({ preco, precoAntigo }) =>
  precoAntigo > preco ? Math.round((1 - preco / precoAntigo) * 100) : 0;

export const estrelas = (avaliacao) => {
  const cheias = Math.min(5, Math.max(0, Math.round(Number(avaliacao) || 0)));
  return "★".repeat(cheias) + "☆".repeat(5 - cheias);
};

// Mais vendidos: os 4 com mais avaliações ganham selo 🔥 e seção própria.
// Produto da API nasce com 0 avaliações: sem avaliação, sem selo/seção
// (antes a única jaqueta da loja virava "mais vendida" duplicada).
export const idsMaisVendidos = () =>
  produtosAtuais
    .filter((p) => (p.avaliacoes ?? 0) > 0)
    .sort((a, b) => b.avaliacoes - a.avaliacoes)
    .slice(0, 4)
    .map((p) => p.id);

// ---------- Busca com sugestões (autocomplete) ----------
// Busca sem diferenciar maiúsculas nem acentos ("tenis" acha "Tênis").
export const normalizarTexto = (texto = "") =>
  String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Termos mostrados quando o campo de busca está vazio.
export const BUSCAS_POPULARES = ["Jaquetas", "Moletons", "Calças", "Tênis", "Acessórios"];

// Produtos relacionados ao termo: nome começando com ele vem primeiro,
// depois nome contendo, categoria e descrição; desempate por avaliação.
export const sugestoesDeBusca = (termoBruto, limite = 6) => {
  const termo = normalizarTexto(String(termoBruto ?? "").trim());
  if (!termo) return [];
  const relevancia = (p) => {
    const nome = normalizarTexto(p.nome);
    if (nome.startsWith(termo)) return 0;
    if (nome.includes(termo)) return 1;
    if (normalizarTexto(nomeCategoria(p.categoria)).includes(termo)) return 2;
    if (normalizarTexto(p.descricao).includes(termo)) return 3;
    return -1;
  };
  return produtosAtuais
    .map((produto) => ({ produto, pontos: relevancia(produto) }))
    .filter(({ pontos }) => pontos >= 0)
    .sort((a, b) =>
      a.pontos - b.pontos ||
      b.produto.avaliacao - a.produto.avaliacao ||
      b.produto.avaliacoes - a.produto.avaliacoes)
    .slice(0, limite)
    .map(({ produto }) => produto);
};

// Depoimentos da seção FEEDBACK.
export const DEPOIMENTOS = [
  { nome: "Rafael M.", detalhe: "São Paulo · Coleção Ártica", texto: "A peça é ainda mais bonita pessoalmente. Esquenta de verdade e o tamanho vestiu perfeito." },
  { nome: "Beatriz L.", detalhe: "Barueri · Coleção Ártica", texto: "Comprei com o cupom e chegou rapidinho. O tecido é pesado, qualidade de marca grande." },
  { nome: "Diego S.", detalhe: "Itapevi · Coleção Ártica", texto: "Virou minha peça oficial. Troquei o tamanho uma vez e foi sem custo, super fácil." },
];
