// Card de um produto na vitrine, com chips de tamanho direto no card:
// dá pra escolher o tamanho e adicionar à BAG sem abrir a nova aba.
// Clicar no card abre o produto em nova aba (ver utils/abrirProduto.js).
import { useState } from "react";
import {
  descontoPct,
  estrelas,
  formatarPreco,
  idsMaisVendidos,
  imagensDoProduto,
  nomeCategoria,
  produtoEsgotado,
  tamanhoEsgotado,
  tamanhoPadrao,
  urlFoto,
} from "../data/produtos.js";
import { useCarrinho } from "../context/CarrinhoContext.jsx";
import BotaoFavorito from "./BotaoFavorito.jsx";

export default function ProductCard({ produto, aoAbrir, favorito = false, aoAlternarFavorito }) {
  const { adicionarNaSacola } = useCarrinho();
  const pct = descontoPct(produto);
  const fotos = imagensDoProduto(produto); // primeira = capa
  const capa = fotos[0] ?? produto.imagem;
  // Tamanho escolhido nos chips (padrão: M, ou o primeiro da lista)
  const [tamanhoEscolhido, setTamanho] = useState(null);
  // Se o tamanho escolhido esgotar (estoque da API), volta pro padrão
  const tamanho =
    tamanhoEscolhido && !tamanhoEsgotado(produto, tamanhoEscolhido)
      ? tamanhoEscolhido
      : tamanhoPadrao(produto);

  return (
    <article
      className="produto"
      tabIndex={0}
      role="button"
      aria-label={`Abrir ${produto.nome} em nova aba`}
      onClick={() => aoAbrir(produto)}
      onKeyDown={(evento) => {
        if (evento.target.closest("button")) return; // chips/botões têm o próprio clique
        if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          aoAbrir(produto);
        }
      }}
    >
      <div className="produto-foto">
        <img src={urlFoto(capa)} alt={produto.nome} loading="lazy" decoding="async" />
        {pct > 0 && <span className="selo-desconto">-{pct}%</span>}
        {produto.novo && <span className="selo-novo">NOVO</span>}
        {idsMaisVendidos().includes(produto.id) && (
          <span className="selo-mais-vendido">🔥 Mais vendido</span>
        )}
        <BotaoFavorito produto={produto} favorito={favorito} aoAlternar={aoAlternarFavorito} />
        {fotos.length > 1 && (
          <span className="selo-fotos" title={`${fotos.length} fotos`} aria-label={`${fotos.length} fotos`}>
            📸 {fotos.length}
          </span>
        )}
      </div>
      <div className="produto-conteudo">
        <p className="produto-categoria">{nomeCategoria(produto.categoria)}</p>
        <h3>{produto.nome}</h3>
        <p className="avaliacao" aria-label={`Avaliação ${produto.avaliacao} de 5`}>
          {estrelas(produto.avaliacao)}{" "}
          <span>
            {(Number(produto.avaliacao) || 0).toFixed(1)} ({produto.avaliacoes ?? 0})
          </span>
        </p>
        {produto.precoAntigo && (
          <p className="preco-antigo">{formatarPreco(produto.precoAntigo)}</p>
        )}
        {/* Preço à esquerda, chips de tamanho à direita */}
        <div className="preco-e-tamanhos">
          <p className="preco">{formatarPreco(produto.preco)}</p>
          <div className="chips-tamanho" role="group" aria-label={`Tamanho de ${produto.nome}`}>
            {produto.tamanhos.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip-tamanho ${t === tamanho ? "selecionado" : ""} ${tamanhoEsgotado(produto, t) ? "esgotado" : ""}`}
                aria-pressed={t === tamanho}
                disabled={tamanhoEsgotado(produto, t)}
                title={tamanhoEsgotado(produto, t) ? `Tamanho ${t} esgotado` : undefined}
                onClick={(evento) => {
                  evento.stopPropagation(); // escolher tamanho não abre a nova aba
                  setTamanho(t);
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <p className="parcelas">
          em até 10x de {formatarPreco(produto.preco / 10)} sem juros
        </p>
        <button
          type="button"
          className="botao-adicionar"
          disabled={produtoEsgotado(produto)}
          onClick={(evento) => {
            evento.stopPropagation(); // não abre a nova aba ao clicar no botão
            adicionarNaSacola(produto.id, tamanho, 1);
          }}
        >
          {produtoEsgotado(produto) ? "Esgotado" : "Adicionar à BAG"}
        </button>
      </div>
    </article>
  );
}
