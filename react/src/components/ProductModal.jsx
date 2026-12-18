// Modal de detalhe (reserva quando o navegador bloqueia a nova aba):
// descrição, tamanho, quantidade e produtos parecidos.
// O estado (tamanho/quantidade) é local do componente, com useState.
import { useEffect, useState } from "react";
import {
  FRETE_GRATIS_A_PARTIR_DE,
  descontoPct,
  estrelas,
  formatarPreco,
  nomeCategoria,
  obterProdutos,
  tamanhoEsgotado,
  tamanhoPadrao,
  urlFoto,
} from "../data/produtos.js";
import { useCarrinho } from "../context/CarrinhoContext.jsx";

export default function ProductModal({ produto, aoFechar, aoAbrirOutro }) {
  const { adicionarNaSacola, setCarrinhoAberto } = useCarrinho();
  const [tamanho, setTamanho] = useState(null);
  const [quantidade, setQuantidade] = useState(1);

  // Quando troca o produto aberto, volta tamanho/quantidade pro padrão.
  useEffect(() => {
    if (!produto) return;
    setTamanho(tamanhoPadrao(produto)); // já pula tamanho esgotado
    setQuantidade(1);
  }, [produto]);

  if (!produto) return null;

  const pct = descontoPct(produto);
  const parecidos = obterProdutos().filter(
    (outro) => outro.categoria === produto.categoria && outro.id !== produto.id
  ).slice(0, 3);

  const comprarAgora = () => {
    adicionarNaSacola(produto.id, tamanho, quantidade, { silencioso: true });
    aoFechar();
    setCarrinhoAberto(true);
  };

  return (
    <div className="modal aberto" role="dialog" aria-modal="true" aria-labelledby="modal-nome">
      <div className="modal-caixa">
        <button type="button" className="modal-fechar" onClick={aoFechar} aria-label="Fechar detalhe">
          ✕
        </button>
        <div className="modal-grade">
          <div className="modal-foto">
            <img src={urlFoto(produto.imagem)} alt={produto.nome} />
          </div>
          <div className="modal-info">
            <p className="produto-categoria">
              {nomeCategoria(produto.categoria)}
              {produto.novo ? " · lançamento" : ""}
            </p>
            <h2 id="modal-nome">{produto.nome}</h2>
            <p className="avaliacao">
              {estrelas(produto.avaliacao)}{" "}
              <span>
                {produto.avaliacao.toFixed(1)} ({produto.avaliacoes} avaliações)
              </span>
            </p>
            {produto.precoAntigo && (
              <p className="preco-antigo">
                {formatarPreco(produto.precoAntigo)} {pct ? `(-${pct}%)` : ""}
              </p>
            )}
            <p className="preco">{formatarPreco(produto.preco)}</p>
            <p className="parcelas">
              em até 10x de {formatarPreco(produto.preco / 10)} sem juros
            </p>
            <p className="modal-descricao">{produto.descricao}</p>

            <p className="rotulo">Tamanho: {tamanho}</p>
            <div className="tamanhos" role="group" aria-label="Escolher tamanho">
              {produto.tamanhos.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`tamanho ${t === tamanho ? "selecionado" : ""} ${tamanhoEsgotado(produto, t) ? "esgotado" : ""}`}
                  aria-pressed={t === tamanho}
                  disabled={tamanhoEsgotado(produto, t)}
                  title={tamanhoEsgotado(produto, t) ? "Esgotado" : undefined}
                  onClick={() => setTamanho(t)}
                >
                  {t}{tamanhoEsgotado(produto, t) ? " · esgotado" : ""}
                </button>
              ))}
            </div>

            <p className="rotulo">Quantidade</p>
            <div className="quantidade">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <strong>{quantidade}</strong>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQuantidade((q) => Math.min(10, q + 1))}
              >
                +
              </button>
            </div>

            <div className="modal-acoes">
              <button
                type="button"
                className="botao-adicionar"
                disabled={tamanhoEsgotado(produto, tamanho)}
                onClick={() => {
                  adicionarNaSacola(produto.id, tamanho, quantidade);
                  aoFechar();
                }}
              >
                {tamanhoEsgotado(produto, tamanho) ? "Esgotado" : "Adicionar à BAG"}
              </button>
              <button
                type="button"
                className="botao-secundario"
                disabled={tamanhoEsgotado(produto, tamanho)}
                onClick={comprarAgora}
              >
                Comprar agora
              </button>
            </div>
            <p className="tamanhos-resumo" style={{ marginTop: "1rem" }}>
              🚚 Frete grátis a partir de {formatarPreco(FRETE_GRATIS_A_PARTIR_DE)} · ↩️ Troca de
              tamanho em até 30 dias
            </p>
          </div>
        </div>

        {parecidos.length > 0 && (
          <div className="parecidos">
            <h3>Você também pode gostar</h3>
            <div className="parecidos-grade">
              {parecidos.map((outro) => (
                <button
                  key={outro.id}
                  type="button"
                  className="parecido"
                  onClick={() => aoAbrirOutro(outro)}
                >
                  <img src={urlFoto(outro.imagem)} alt={outro.nome} loading="lazy" />
                  <div>
                    <strong>{outro.nome}</strong>
                    <span>{formatarPreco(outro.preco)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
