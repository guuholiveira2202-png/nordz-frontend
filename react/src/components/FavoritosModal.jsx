// Painel de favoritos (botão ❤️ no topo): lista as peças salvas,
// abre o produto ou remove do coração. Vazio ganha convite simpático.
// Produto que saiu do catálogo continua listável pra remover —
// nada some sem o cliente mandar.
import { useEffect, useRef } from "react";
import {
  formatarPreco,
  imagensDoProduto,
  nomeCategoria,
  produtoPorId,
  produtoEsgotado,
  urlFoto,
} from "../data/produtos.js";

export default function FavoritosModal({
  aberto,
  favoritos,
  carregandoCatalogo,
  aoFechar,
  aoAbrirProduto,
  aoRemover,
}) {
  const tituloRef = useRef(null);

  useEffect(() => {
    if (aberto) tituloRef.current?.focus();
  }, [aberto]);

  if (!aberto) return null;

  const itens = favoritos.map((id) => ({ id, produto: produtoPorId(id) ?? null }));

  return (
    <div className="modal aberto" role="dialog" aria-modal="true" aria-labelledby="favoritos-titulo">
      <div className="modal-caixa conta-caixa favoritos-caixa">
        <button
          type="button"
          className="modal-fechar"
          aria-label="Fechar favoritos"
          onClick={aoFechar}
        >
          ✕
        </button>
        <div className="checkout conta favoritos">
          <div className="checkout-topo">
            <p className="microtexto">[ FAVORITOS ] [ COLEÇÃO ÁRTICA 01 ]</p>
            <h2 id="favoritos-titulo" ref={tituloRef} tabIndex={-1}>
              ❤️ Meus favoritos
              {itens.length > 0 ? ` (${itens.length})` : ""}
            </h2>
          </div>

          {itens.length === 0 ? (
            <div className="conta-vazio favoritos-vazio">
              <div className="conta-vazio-icone" aria-hidden="true">🤍</div>
              <h3>Nenhum favorito ainda</h3>
              <p>
                Toque no coração 🤍 de uma peça pra guardar ela aqui e
                achar rapidinho depois. ❄️
              </p>
              <button type="button" className="botao-adicionar" onClick={aoFechar}>
                Ver a coleção ❄️
              </button>
            </div>
          ) : (
            <ul className="favoritos-lista" aria-label="Seus produtos favoritos">
              {itens.map(({ id, produto }) => (
                <li key={String(id)} className="favorito-item">
                  {produto ? (
                    <>
                      <img
                        src={urlFoto(imagensDoProduto(produto)[0] ?? produto.imagem)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="favorito-info">
                        <span className="produto-categoria">
                          {nomeCategoria(produto.categoria)}
                        </span>
                        <strong>{produto.nome}</strong>
                        <span className="favorito-preco">
                          {formatarPreco(produto.preco)}
                          {produtoEsgotado(produto) ? " · esgotado 😕" : ""}
                        </span>
                      </div>
                      <div className="favorito-acoes">
                        <button
                          type="button"
                          className="favorito-abrir"
                          onClick={() => aoAbrirProduto(produto)}
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          className="favorito-remover"
                          aria-label={`Remover ${produto.nome} dos favoritos`}
                          title="Remover dos favoritos"
                          onClick={() => aoRemover(produto)}
                        >
                          💔 Remover
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="favorito-sem-foto" aria-hidden="true">🧊</div>
                      <div className="favorito-info">
                        <strong>
                          {carregandoCatalogo
                            ? "Carregando a coleção…"
                            : "Peça fora do catálogo"}
                        </strong>
                        <span className="favorito-preco">
                          {carregandoCatalogo
                            ? "Buscando suas peças salvas."
                            : "Ela não está mais na loja, mas o coração continua seu."}
                        </span>
                      </div>
                      <div className="favorito-acoes">
                        <button
                          type="button"
                          className="favorito-remover"
                          aria-label="Remover peça fora do catálogo dos favoritos"
                          onClick={() => aoRemover({ id, nome: "Peça fora do catálogo" })}
                        >
                          💔 Remover
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
