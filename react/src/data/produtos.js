// Dados da NORDZ — os MESMOS produtos da versão HTML (Coleção Ártica 01).
// Ficam separados dos componentes: pra trocar a coleção, edite só este arquivo.

// ============================================================
// CONFIGURAÇÃO: endereço do backend (produtos, pedidos, cupons).
// Local: http://localhost:3333
// Depois de publicar o backend (Render/Railway), troque pela
// URL pública, ex.: "https://nordz-backend.onrender.com"
// Se o backend estiver desligado, a loja usa os dados locais
// abaixo (modo demonstração) e nada quebra.
// ============================================================
export const URL_BACKEND = ["localhost","127.0.0.1"].includes(location.hostname) ? "http://localhost:3333" : "https://nordz-backend.onrender.com";

// Catálogo local (modo demonstração). Com o backend ligado, o App
// troca pelo catálogo da API via definirCatalogo() — é assim que as
// roupas novas cadastradas no ADM aparecem na loja.
const CATEGORIAS_LOCAIS = [
      { id: "jaquetas", nome: "Jaquetas", descricao: "Puffers e corta-ventos pra encarar o frio de verdade." },
      { id: "moletons", nome: "Moletons", descricao: "Hoodies pesados e fleece térmico, camada base do outfit." },
      { id: "calcas", nome: "Calças", descricao: "Cargo, jeans baggy e jogger com modelagem street." },
      { id: "tenis", nome: "Tênis", descricao: "Sneakers street pra fechar o outfit — arraste para o lado →" },
      { id: "acessorios", nome: "Acessórios", descricao: "Gorros, mochilas e óculos pra fechar o visual ártico." },
    ];

const foto = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=75`;
    const TAMANHOS_ROUPA = ["P", "M", "G", "GG"];
    const TAMANHOS_CALCA = ["38", "40", "42", "44", "46"];
    const TAMANHOS_TENIS = ["34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"];

    // Troque os produtos aqui: nome, preço, foto e tamanhos de cada peça.
    const PRODUTOS_LOCAIS = [
      // Jaquetas
      { id: 1, nome: "Puffer Aurora Prateada", categoria: "jaquetas", preco: 549.9, precoAntigo: 749.9, avaliacao: 4.9, avaliacoes: 412, novo: true, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1544923246-77307dd654cb"), descricao: "Puffer volumosa com enchimento térmico, capuz removível e acabamento prateado fosco. A peça principal da Coleção Ártica 01." },
      { id: 2, nome: "Puffer Stealth Preta", categoria: "jaquetas", preco: 499.9, precoAntigo: 649.9, avaliacao: 4.8, avaliacoes: 364, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1551028719-00167b16eac5"), descricao: "Preta, pesada e impermeável. Zíperes selados, bolsos internos e gola alta contra o vento." },
      { id: 3, nome: "Jaqueta Corta-Vento Glacier", categoria: "jaquetas", preco: 329.9, precoAntigo: 429.9, avaliacao: 4.7, avaliacoes: 198, novo: true, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1551537482-f2075a1d41f2"), descricao: "Tecido técnico leve que corta o vento e repele garoa, com capuz ajustável e barra com elástico." },
      { id: 4, nome: "Parka Polar Off-White", categoria: "jaquetas", preco: 599.9, precoAntigo: null, avaliacao: 4.9, avaliacoes: 156, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1539533018447-63fcce2678e3"), descricao: "Parka longa off-white com forro felpado e cintura marcada. Feita pra neve da cidade." },
      // Moletons
      { id: 5, nome: "Hoodie Heavy Azul-Gelo", categoria: "moletons", preco: 249.9, precoAntigo: 329.9, avaliacao: 4.9, avaliacoes: 458, novo: true, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1556821840-3a63f95609a7"), descricao: "Gramatura heavy 400g, capuz duplo e bolso canguru. A camada que segura o frio por baixo da puffer." },
      { id: 6, nome: "Moletom Fleece Térmico Cinza", categoria: "moletons", preco: 199.9, precoAntigo: 259.9, avaliacao: 4.8, avaliacoes: 267, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1618354691373-d851c5c3a990"), descricao: "Fleece térmico macio com gola alta e punhos canelados. Esquenta sem pesar." },
      { id: 7, nome: "Camiseta Oversized Preta", categoria: "moletons", preco: 99.9, precoAntigo: 139.9, avaliacao: 4.8, avaliacoes: 689, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1503341504253-dff4815485f1"), descricao: "Algodão pesado 220g, ombro caído e gola reforçada. A base de qualquer outfit street." },
      { id: 8, nome: "Camiseta Graphic Montanha", categoria: "moletons", preco: 109.9, precoAntigo: null, avaliacao: 4.7, avaliacoes: 238, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1576566588028-4147f3842f27"), descricao: "Estampa de montanha nas costas em silk de alta definição que não racha na lavagem." },
      // Calças
      { id: 9, nome: "Calça Cargo Preta", categoria: "calcas", preco: 219.9, precoAntigo: 289.9, avaliacao: 4.8, avaliacoes: 364, novo: true, tamanhos: TAMANHOS_CALCA, imagem: foto("photo-1517438476312-10d79c077509"), descricao: "Seis bolsos, barra ajustável e tecido ripstop resistente. A cargo que combina com qualquer bota." },
      { id: 10, nome: "Calça Jeans Baggy Azul", categoria: "calcas", preco: 229.9, precoAntigo: 299.9, avaliacao: 4.7, avaliacoes: 289, tamanhos: TAMANHOS_CALCA, imagem: foto("photo-1542272604-787c3835535d"), descricao: "Modelagem baggy anos 2000, jeans 100% algodão sem elastano e lavagem média." },
      { id: 11, nome: "Calça Jogger Fleece", categoria: "calcas", preco: 169.9, precoAntigo: 219.9, avaliacao: 4.6, avaliacoes: 198, tamanhos: TAMANHOS_ROUPA, imagem: foto("photo-1594633312681-425c7b97ccd1"), descricao: "Fleece felpado com punho na barra e cordão na cintura. Conforto térmico pra todo dia." },
      { id: 12, nome: "Bermuda Cargo Sarja", categoria: "calcas", preco: 139.9, precoAntigo: null, avaliacao: 4.7, avaliacoes: 143, tamanhos: TAMANHOS_CALCA, imagem: foto("photo-1591195853828-11db59a44f6b"), descricao: "Sarja leve com bolsos laterais e comprimento acima do joelho, pra quando o frio dá trégua." },
      // Tênis (fileira para arrastar para o lado)
      { id: 17, nome: "Tênis Runner Vermelho", categoria: "tenis", preco: 449.9, precoAntigo: 599.9, avaliacao: 4.9, avaliacoes: 512, novo: true, tamanhos: TAMANHOS_TENIS, imagem: foto("photo-1542291026-7eec264c27ff"), descricao: "Runner leve com amortecimento responsivo e cabedal respirável. O tênis que chama atenção no outfit." },
      { id: 18, nome: "Tênis Street Branco", categoria: "tenis", preco: 399.9, precoAntigo: 499.9, avaliacao: 4.8, avaliacoes: 438, tamanhos: TAMANHOS_TENIS, imagem: foto("photo-1600185365483-26d7a4cc7519"), descricao: "Clássico branco de cano baixo, combina com cargo, baggy e jogger. Solado de borracha com grip." },
      { id: 19, nome: "Tênis Chunky Azul-Gelo", categoria: "tenis", preco: 499.9, precoAntigo: null, avaliacao: 4.7, avaliacoes: 221, novo: true, tamanhos: TAMANHOS_TENIS, imagem: foto("photo-1595950653106-6c9ebd614d3a"), descricao: "Solado chunky e detalhes azul-gelo no clima da Coleção Ártica. Conforto pra andar o dia todo." },
      { id: 20, nome: "Tênis Skate Preto", categoria: "tenis", preco: 349.9, precoAntigo: 449.9, avaliacao: 4.8, avaliacoes: 356, tamanhos: TAMANHOS_TENIS, imagem: foto("photo-1608231387042-66d1773070a5"), descricao: "Cano médio reforçado, palmilha macia e visual skate old school pra usar com qualquer calça." },
      // Acessórios
      { id: 13, nome: "Gorro Beanie Canelado", categoria: "acessorios", preco: 69.9, precoAntigo: 99.9, avaliacao: 4.8, avaliacoes: 521, tamanhos: ["Único"], imagem: foto("photo-1576871337622-98d48d1cf531"), descricao: "Tricô canelado com dobra e etiqueta bordada. O clássico do inverno street." },
      { id: 14, nome: "Mochila Urban Impermeável", categoria: "acessorios", preco: 269.9, precoAntigo: 349.9, avaliacao: 4.9, avaliacoes: 267, novo: true, tamanhos: ["Único"], imagem: foto("photo-1553062407-98eeb64c6a62"), descricao: "Compartimento pra notebook de 15 polegadas, tecido impermeável e bolso antifurto nas costas." },
      { id: 15, nome: "Óculos Ski Retrô", categoria: "acessorios", preco: 149.9, precoAntigo: 199.9, avaliacao: 4.6, avaliacoes: 132, tamanhos: ["Único"], imagem: foto("photo-1572635196237-14b3f281503f"), descricao: "Armação larga estilo ski com lente UV400 espelhada. Acompanha case rígido e flanela." },
      { id: 16, nome: "Boné Aba Reta Preto", categoria: "acessorios", preco: 89.9, precoAntigo: 119.9, avaliacao: 4.8, avaliacoes: 431, tamanhos: ["Único"], imagem: foto("photo-1588850561407-ed78c282e89b"), descricao: "Aba reta, bordado frontal e ajuste snapback. Pra usar com ou sem capuz." },
    ];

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
// Demo também ganha `imagens: [capa]`: o resto da loja pode confiar
// que todo produto tem a lista (1 foto = sem galeria).
let produtosAtuais = PRODUTOS_LOCAIS.map((p) => ({ ...p, imagens: imagensDoProduto(p) }));
let categoriasAtuais = CATEGORIAS_LOCAIS;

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

// Estoque por tamanho: só existe quando os dados vêm da API.
// No modo demonstração (sem backend) nada aparece como esgotado.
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
export const BUSCAS_POPULARES = ["Puffer", "Moletons", "Cargo", "Tênis", "Gorro"];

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
  { nome: "Rafael M.", detalhe: "São Paulo · Puffer Aurora", texto: "A puffer prateada é ainda mais bonita pessoalmente. Esquenta de verdade e o tamanho M vestiu perfeito." },
  { nome: "Beatriz L.", detalhe: "Barueri · Hoodie Heavy", texto: "Comprei o hoodie azul-gelo com o cupom e chegou rapidinho. O tecido é pesado, qualidade de marca grande." },
  { nome: "Diego S.", detalhe: "Itapevi · Calça Cargo", texto: "A cargo preta virou minha calça oficial. Troquei o tamanho uma vez e foi sem custo, super fácil." },
];
