// Carrinho global com Context API + hooks modernos.
// Qualquer componente usa useCarrinho() pra ler/mexer na sacola,
// sem precisar passar props de pai pra filho o tempo todo.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  CHAVE_SACOLA,
  CUPONS_LOCAIS,
  FRETE_GRATIS_A_PARTIR_DE,
  FRETE_PADRAO,
  URL_BACKEND,
  produtoPorId,
} from "../data/produtos.js";

const CarrinhoContext = createContext(null);

// Hook personalizado: atalho pra acessar o contexto do carrinho.
export const useCarrinho = () => {
  const contexto = useContext(CarrinhoContext);
  if (!contexto) throw new Error("useCarrinho precisa estar dentro de <CarrinhoProvider>");
  return contexto;
};

// Teto de quantidade: estoque do tamanho (API) e limite do backend (50).
const tetoQuantidade = (produto, tamanho) => {
  const estoque = produto?.estoque?.[tamanho];
  return estoque === undefined ? 50 : Math.min(50, Math.max(0, Math.trunc(estoque)));
};

// Lê a sacola salva no navegador (localStorage), igual à versão HTML.
// Dado salvo pode vir de versão antiga/adulterado: valida item a item
// (sacola não-array derrubava a loja inteira na abertura).
const carregarSacolaSalva = () => {
  const vazio = { sacola: [], cupomAplicado: null, cupomDescontoPct: 0 };
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_SACOLA) ?? "null");
    if (!salvo || typeof salvo !== "object") return vazio;
    const cupomBruto = typeof salvo.cupomAplicado === "string" ? salvo.cupomAplicado : null;
    const cupomDescontoPct = Math.min(90, Math.max(0,
      Number(salvo.cupomDescontoPct) || CUPONS_LOCAIS[cupomBruto] || 0));
    const porChave = new Map();
    for (const item of Array.isArray(salvo.sacola) ? salvo.sacola : []) {
      const produto = produtoPorId(item?.id);
      const quantidade = Math.trunc(Number(item?.quantidade));
      if (!produto || !produto.tamanhos.includes(item.tamanho) || !(quantidade > 0)) continue;
      const chave = `${item.id}-${item.tamanho}`;
      const atual = porChave.get(chave);
      porChave.set(chave, {
        id: item.id,
        tamanho: item.tamanho,
        quantidade: Math.min(50, (atual?.quantidade ?? 0) + quantidade),
      });
    }
    return {
      sacola: [...porChave.values()],
      cupomAplicado: cupomDescontoPct ? cupomBruto : null,
      cupomDescontoPct,
    };
  } catch {
    return vazio;
  }
};

export function CarrinhoProvider({ children }) {
  // useState com função inicial: roda uma vez só, na primeira renderização.
  const [inicial] = useState(carregarSacolaSalva);
  const [sacola, setSacola] = useState(inicial.sacola); // itens: { id, tamanho, quantidade }
  const [cupomAplicado, setCupomAplicado] = useState(inicial.cupomAplicado);
  const [cupomDescontoPct, setCupomDescontoPct] = useState(inicial.cupomDescontoPct);
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);
  const [toast, setToast] = useState("");
  const [toastVisivel, setToastVisivel] = useState(false);
  const [toastChave, setToastChave] = useState(0);
  const sacolaRef = useRef(sacola);
  sacolaRef.current = sacola;
  const sequenciaCupom = useRef(0);

  // useEffect: toda vez que a sacola/cupom muda, salva no navegador.
  useEffect(() => {
    try {
      localStorage.setItem(
        CHAVE_SACOLA,
        JSON.stringify({ sacola, cupomAplicado, cupomDescontoPct })
      );
    } catch {
      /* navegador sem localStorage: a sacola funciona só na sessão */
    }
  }, [sacola, cupomAplicado, cupomDescontoPct]);

  // Aviso rápido (toast): some sozinho em 3s. A chave faz uma
  // notificação nova (mesmo com o mesmo texto) reiniciar o timer,
  // substituindo a anterior sem empilhar nem ficar presa na tela.
  useEffect(() => {
    if (!toastVisivel) return undefined;
    const timer = setTimeout(() => setToastVisivel(false), 3000);
    return () => clearTimeout(timer); // limpeza do efeito
  }, [toastVisivel, toastChave]);

  const mostrarToast = useCallback((mensagem) => {
    setToast(mensagem);
    setToastVisivel(true);
    setToastChave((chave) => chave + 1);
  }, []);
  const fecharToast = useCallback(() => setToastVisivel(false), []);

  // Devolve true se entrou (a nova aba/modal usam pra não anunciar
  // sucesso quando o produto sumiu ou o tamanho esgotou).
  const adicionarNaSacola = useCallback(
    (id, tamanho, quantidade = 1, { silencioso = false } = {}) => {
      const produto = produtoPorId(id);
      const qtd = Math.trunc(Number(quantidade)) || 0;
      if (!produto || !produto.tamanhos.includes(tamanho) || qtd < 1) {
        if (!silencioso) mostrarToast("⚠️ Esse produto não está mais disponível.");
        return false;
      }
      const teto = tetoQuantidade(produto, tamanho);
      const jaNaSacola = sacolaRef.current.find(
        (item) => item.id === id && item.tamanho === tamanho)?.quantidade ?? 0;
      const entra = Math.min(qtd, teto - jaNaSacola);
      if (entra < 1) {
        if (!silencioso) {
          mostrarToast(teto === 0
            ? `⚠️ ${produto.nome} (tam. ${tamanho}) está esgotado.`
            : `⚠️ Só restam ${teto} un. de ${produto.nome} (tam. ${tamanho}) — já estão na BAG.`);
        }
        return false;
      }
      setSacola((atual) => {
        const existente = atual.find((item) => item.id === id && item.tamanho === tamanho);
        if (existente) {
          return atual.map((item) =>
            item === existente
              ? { ...item, quantidade: Math.min(teto, item.quantidade + entra) }
              : item
          );
        }
        return [...atual, { id, tamanho, quantidade: entra }];
      });
      if (!silencioso) {
        mostrarToast(entra < qtd
          ? `✅ ${produto.nome} (tam. ${tamanho}): entraram ${entra} un. (estoque máximo)`
          : `✅ ${produto.nome} (tam. ${tamanho}) entrou na BAG`);
      }
      return true;
    },
    [mostrarToast]
  );

  const mudarQuantidade = useCallback((id, tamanho, delta) => {
    const teto = tetoQuantidade(produtoPorId(id), tamanho);
    setSacola((atual) =>
      atual
        .map((item) =>
          item.id === id && item.tamanho === tamanho
            ? { ...item, quantidade: Math.min(teto, item.quantidade + delta) }
            : item
        )
        .filter((item) => item.quantidade > 0)
    );
  }, []);

  const removerDaSacola = useCallback((id, tamanho) => {
    setSacola((atual) => atual.filter((item) => !(item.id === id && item.tamanho === tamanho)));
  }, []);

  // Cupom: com o backend ligado, quem valida é a API (cupons criados
  // no ADM valem aqui). Desligado, cai pro cupom local BEMVINDO10.
  // Devolve { ok, descontoPct } ou { ok: false, erro }.
  const aplicarCupom = useCallback(
    async (codigo) => {
      const normalizado = String(codigo ?? "").trim().toUpperCase();
      if (!normalizado) return { ok: false, erro: "Digite um cupom." };
      const sequencia = ++sequenciaCupom.current;
      const subtotalDe = (itens) => itens.reduce(
        (soma, item) => soma + (produtoPorId(item.id)?.preco ?? 0) * item.quantidade, 0);
      const subtotalAtual = subtotalDe(sacolaRef.current);
      // Sacola mudou durante a validação (compra mínima pode ter
      // mudado) ou outra aplicação venceu: não aplica por cima.
      const desatualizado = () =>
        sequencia !== sequenciaCupom.current ||
        subtotalDe(sacolaRef.current) !== subtotalAtual;
      const erroDesatualizado = { ok: false, erro: "A sacola mudou — aplique o cupom de novo." };
      try {
        const resposta = await fetch(`${URL_BACKEND}/api/cupons/validar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo: normalizado, subtotal: subtotalAtual }),
          // 60s: o Render gratuito dorme; com 2,5s um cupom válido do
          // ADM era recusado e o BEMVINDO10 desativado era aceito local.
          signal: AbortSignal.timeout(60_000),
        });
        const corpo = await resposta.json().catch(() => ({}));
        if (desatualizado()) return erroDesatualizado;
        if (resposta.ok) {
          const pct = Math.min(90, Math.max(0, Number(corpo.descontoPct) || 0));
          setCupomAplicado(normalizado);
          setCupomDescontoPct(pct);
          return { ok: true, descontoPct: pct };
        }
        // Cupom errado não apaga o que já estava aplicado
        return { ok: false, erro: corpo.erro || "Cupom inválido. Dica: tente BEMVINDO10 😉" };
      } catch {
        if (desatualizado()) return erroDesatualizado;
        // Backend desligado: modo demonstração com o cupom local
        if (normalizado in CUPONS_LOCAIS) {
          setCupomAplicado(normalizado);
          setCupomDescontoPct(CUPONS_LOCAIS[normalizado]);
          return { ok: true, descontoPct: CUPONS_LOCAIS[normalizado] };
        }
        return { ok: false, erro: "Cupom inválido. Dica: tente BEMVINDO10 😉" };
      }
    },
    []
  );

  const removerCupom = useCallback(() => {
    sequenciaCupom.current++;
    setCupomAplicado(null);
    setCupomDescontoPct(0);
  }, []);

  // Depois que o catálogo da API chega, tira da sacola itens de
  // produtos que não existem mais (ex.: excluídos no ADM), tamanho
  // que sumiu ou esgotou, e corta a quantidade no estoque atual.
  const validarSacolaComCatalogo = useCallback(() => {
    setSacola((atual) => atual.flatMap((item) => {
      const produto = produtoPorId(item.id);
      if (!produto || !produto.tamanhos.includes(item.tamanho)) return [];
      const quantidade = Math.min(item.quantidade, tetoQuantidade(produto, item.tamanho));
      return quantidade > 0 ? [{ ...item, quantidade }] : [];
    }));
  }, []);

  const limparSacola = useCallback(() => {
    setSacola([]);
    setCupomAplicado(null);
    setCupomDescontoPct(0);
  }, []);

  // useMemo: só recalcula os totais quando a sacola ou o cupom mudam.
  const totais = useMemo(() => {
    const subtotal = sacola.reduce(
      (soma, item) => soma + (produtoPorId(item.id)?.preco ?? 0) * item.quantidade,
      0
    );
    const desconto = cupomAplicado
      ? Math.min(subtotal, subtotal * (Math.min(90, Math.max(0, cupomDescontoPct)) / 100))
      : 0;
    const frete =
      sacola.length === 0
        ? 0
        : subtotal - desconto >= FRETE_GRATIS_A_PARTIR_DE
          ? 0
          : FRETE_PADRAO;
    const totalItens = sacola.reduce((soma, item) => soma + item.quantidade, 0);
    return { subtotal, desconto, frete, total: subtotal - desconto + frete, totalItens };
  }, [sacola, cupomAplicado, cupomDescontoPct]);

  const valor = {
    sacola,
    cupomAplicado,
    cupomDescontoPct,
    carrinhoAberto,
    setCarrinhoAberto,
    toast,
    toastVisivel,
    mostrarToast,
    fecharToast,
    adicionarNaSacola,
    mudarQuantidade,
    removerDaSacola,
    aplicarCupom,
    removerCupom,
    validarSacolaComCatalogo,
    limparSacola,
    ...totais,
  };

  return <CarrinhoContext.Provider value={valor}>{children}</CarrinhoContext.Provider>;
}
