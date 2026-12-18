// Carrinho global com Context API + hooks modernos.
// Qualquer componente usa useCarrinho() pra ler/mexer na sacola,
// sem precisar passar props de pai pra filho o tempo todo.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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

// Lê a sacola salva no navegador (localStorage), igual à versão HTML.
const carregarSacolaSalva = () => {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_SACOLA) ?? "null");
    if (!salvo) return { sacola: [], cupomAplicado: null, cupomDescontoPct: 0 };
    const cupomDescontoPct =
      Number(salvo.cupomDescontoPct) || CUPONS_LOCAIS[salvo.cupomAplicado] || 0;
    return {
      sacola: (salvo.sacola ?? []).filter((item) => produtoPorId(item.id)),
      cupomAplicado: cupomDescontoPct ? salvo.cupomAplicado : null,
      cupomDescontoPct,
    };
  } catch {
    return { sacola: [], cupomAplicado: null, cupomDescontoPct: 0 };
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

  const adicionarNaSacola = useCallback(
    (id, tamanho, quantidade = 1, { silencioso = false } = {}) => {
      setSacola((atual) => {
        const existente = atual.find((item) => item.id === id && item.tamanho === tamanho);
        if (existente) {
          return atual.map((item) =>
            item === existente ? { ...item, quantidade: item.quantidade + quantidade } : item
          );
        }
        return [...atual, { id, tamanho, quantidade }];
      });
      if (!silencioso) {
        mostrarToast(`✅ ${produtoPorId(id).nome} (tam. ${tamanho}) entrou na BAG`);
      }
    },
    [mostrarToast]
  );

  const mudarQuantidade = useCallback((id, tamanho, delta) => {
    setSacola((atual) =>
      atual
        .map((item) =>
          item.id === id && item.tamanho === tamanho
            ? { ...item, quantidade: item.quantidade + delta }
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
      const normalizado = codigo.trim().toUpperCase();
      if (!normalizado) return { ok: false, erro: "Digite um cupom." };
      const subtotalAtual = sacola.reduce(
        (soma, item) => soma + (produtoPorId(item.id)?.preco ?? 0) * item.quantidade,
        0
      );
      try {
        const resposta = await fetch(`${URL_BACKEND}/api/cupons/validar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo: normalizado, subtotal: subtotalAtual }),
          signal: AbortSignal.timeout(2500),
        });
        const corpo = await resposta.json().catch(() => ({}));
        if (resposta.ok) {
          setCupomAplicado(normalizado);
          setCupomDescontoPct(corpo.descontoPct);
          return { ok: true, descontoPct: corpo.descontoPct };
        }
        setCupomAplicado(null);
        setCupomDescontoPct(0);
        return { ok: false, erro: corpo.erro || "Cupom inválido. Dica: tente BEMVINDO10 😉" };
      } catch {
        // Backend desligado: modo demonstração com o cupom local
        if (normalizado in CUPONS_LOCAIS) {
          setCupomAplicado(normalizado);
          setCupomDescontoPct(CUPONS_LOCAIS[normalizado]);
          return { ok: true, descontoPct: CUPONS_LOCAIS[normalizado] };
        }
        setCupomAplicado(null);
        setCupomDescontoPct(0);
        return { ok: false, erro: "Cupom inválido. Dica: tente BEMVINDO10 😉" };
      }
    },
    [sacola]
  );

  // Depois que o catálogo da API chega, tira da sacola itens de
  // produtos que não existem mais (ex.: excluídos no ADM).
  const validarSacolaComCatalogo = useCallback(() => {
    setSacola((atual) => atual.filter((item) => produtoPorId(item.id)));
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
    const desconto = cupomAplicado ? subtotal * (cupomDescontoPct / 100) : 0;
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
    validarSacolaComCatalogo,
    limparSacola,
    ...totais,
  };

  return <CarrinhoContext.Provider value={valor}>{children}</CarrinhoContext.Provider>;
}
