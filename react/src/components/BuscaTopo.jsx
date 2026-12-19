// Pesquisa compacta em pílula com sugestões (autocomplete):
// ao digitar, aparecem produtos relacionados ao texto escrito.
// Clicar numa sugestão abre o produto em nova aba; ↑/↓ navegam e Enter abre a destacada.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BUSCAS_POPULARES,
  formatarPreco,
  nomeCategoria,
  normalizarTexto,
  sugestoesDeBusca,
  urlFoto,
} from "../data/produtos.js";

// Destaca no nome o trecho que casou com o termo buscado.
function NomeDestacado({ nome, termo }) {
  const posicao = normalizarTexto(nome).indexOf(normalizarTexto(termo.trim()));
  if (posicao < 0 || !termo.trim()) return nome;
  const fim = posicao + termo.trim().length;
  return (
    <>
      {nome.slice(0, posicao)}
      <mark>{nome.slice(posicao, fim)}</mark>
      {nome.slice(fim)}
    </>
  );
}

export default function BuscaTopo({ busca, aoMudarBusca, aoAbrirProduto, aoMudarAberto, semProdutos = false }) {
  const [aberto, setAberto] = useState(false);
  const [indice, setIndice] = useState(-1); // sugestão destacada pelas setas
  const formRef = useRef(null);
  const painelRef = useRef(null);
  const campoRef = useRef(null);

  const termo = busca.trim();
  // Itens do painel: produtos relacionados ou, com o campo vazio, buscas populares.
  const itens = useMemo(
    () =>
      semProdutos
        ? [] // carregando ou loja vazia: nada de sugestão de exemplo
        : termo
          ? sugestoesDeBusca(termo).map((produto) => ({ tipo: "produto", produto }))
          // Popular só se achar algo no catálogo atual (loja só com
          // jaqueta não sugere "Tênis"/"Gorro" pra cair no vazio)
          : BUSCAS_POPULARES
              .filter((popular) => sugestoesDeBusca(popular, 1).length > 0)
              .map((popular) => ({ tipo: "termo", termo: popular })),
    [termo, semProdutos]
  );

  const fechar = () => {
    setAberto(false);
    setIndice(-1);
  };

  const escolher = (item) => {
    if (!item) return;
    if (item.tipo === "produto") {
      fechar();
      aoAbrirProduto(item.produto);
    } else {
      // Termo popular: preenche a busca e já mostra as sugestões dele
      aoMudarBusca(item.termo);
      setIndice(-1);
      setAberto(true);
      campoRef.current?.focus();
    }
  };

  // Catálogo trocou e a lista encolheu: destaque não aponta pro vazio
  useEffect(() => {
    if (indice >= itens.length) setIndice(itens.length - 1);
  }, [itens.length, indice]);

  // Avisa o App: com o painel aberto, o menu de categorias some do caminho.
  useEffect(() => {
    aoMudarAberto?.(aberto);
  }, [aberto, aoMudarAberto]);

  // Clique fora da busca fecha o painel.
  useEffect(() => {
    const aoClicarFora = (evento) => {
      if (formRef.current && !formRef.current.contains(evento.target)) fechar();
    };
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, []);

  // Mantém a sugestão destacada visível dentro do painel.
  useEffect(() => {
    if (aberto && indice >= 0) {
      painelRef.current
        ?.querySelector(`#sugestao-${indice}`)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [aberto, indice]);

  const aoTeclar = (evento) => {
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      evento.preventDefault();
      setAberto(true);
      if (!itens.length) return;
      setIndice((atual) =>
        evento.key === "ArrowDown"
          ? (atual + 1) % itens.length
          : atual <= 0
            ? itens.length - 1
            : atual - 1
      );
    } else if (evento.key === "Enter" && aberto && indice >= 0) {
      evento.preventDefault(); // abre a destacada em vez de enviar o formulário
      escolher(itens[indice]);
    } else if (evento.key === "Escape" && aberto) {
      evento.stopPropagation(); // fecha só o painel, sem fechar modal/sacola
      fechar();
    }
  };

  return (
    <form
      className="busca-topo"
      role="search"
      ref={formRef}
      onSubmit={(evento) => {
        evento.preventDefault();
        fechar();
        document.querySelector("#vitrine")?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <span className="busca-icone" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></svg></span>
      <input
        id="busca"
        ref={campoRef}
        type="search"
        placeholder="Buscar produtos..."
        aria-label="Buscar produtos"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={aberto}
        aria-controls="busca-sugestoes"
        aria-activedescendant={aberto && indice >= 0 ? `sugestao-${indice}` : undefined}
        value={busca}
        onChange={(evento) => {
          aoMudarBusca(evento.target.value); // filtragem em tempo real continua
          setIndice(-1);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onKeyDown={aoTeclar}
      />

      {busca && (
        <button
          className="busca-limpar"
          type="button"
          aria-label="Limpar busca"
          title="Limpar busca"
          onClick={() => {
            aoMudarBusca("");
            setIndice(-1);
            setAberto(true);
            campoRef.current?.focus();
          }}
        >
          ✕
        </button>
      )}

      {/* Sugestões relacionadas ao que a pessoa está escrevendo */}
      {aberto && (
        <div
          className="busca-sugestoes"
          id="busca-sugestoes"
          role="listbox"
          aria-label="Sugestões de busca"
          ref={painelRef}
        >
          {semProdutos ? (
            <p className="sugestao-vazia">Nenhum produto ainda — volte em breve ❄️</p>
          ) : !termo ? (
            <>
              <p className="sugestao-titulo">Buscas populares</p>
              <div className="sugestoes-populares">
                {itens.map((item, i) => (
                  <button
                    key={item.termo}
                    type="button"
                    id={`sugestao-${i}`}
                    role="option"
                    aria-selected={i === indice}
                    className={`sugestao-termo ${i === indice ? "destacada" : ""}`}
                    onMouseEnter={() => setIndice(i)}
                    onClick={() => escolher(item)}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></svg> {item.termo}
                  </button>
                ))}
              </div>
            </>
          ) : itens.length > 0 ? (
            <>
              <p className="sugestao-titulo">Sugestões</p>
              {itens.map(({ produto }, i) => (
                <button
                  key={produto.id}
                  type="button"
                  id={`sugestao-${i}`}
                  role="option"
                  aria-selected={i === indice}
                  className={`sugestao-item ${i === indice ? "destacada" : ""}`}
                  onMouseEnter={() => setIndice(i)}
                  onClick={() => escolher(itens[i])}
                >
                  <img src={urlFoto(produto.imagem)} alt="" loading="lazy" decoding="async" />
                  <span className="sugestao-info">
                    <span className="sugestao-nome">
                      <NomeDestacado nome={produto.nome} termo={termo} />
                    </span>
                    <span className="sugestao-categoria">
                      {nomeCategoria(produto.categoria)}
                    </span>
                  </span>
                  <span className="sugestao-preco">{formatarPreco(produto.preco)}</span>
                </button>
              ))}
            </>
          ) : (
            <p className="sugestao-vazia">Nenhum produto para '{termo}' 😕</p>
          )}
        </div>
      )}
    </form>
  );
}
