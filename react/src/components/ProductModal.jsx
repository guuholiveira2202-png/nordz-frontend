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
import GaleriaProduto from "./GaleriaProduto.jsx";
import BotaoFavorito from "./BotaoFavorito.jsx";
import AviseMe from "./AviseMe.jsx";

export default function ProductModal({
  produto,
  aoFechar,
  aoAbrirOutro,
  favorito = false,
  aoAlternarFavorito,
  sessaoConta,
  mostrarToast,
}) {
  const { adicionarNaSacola, setCarrinhoAberto } = useCarrinho();
  const [tamanho, setTamanho] = useState(null);
  const [quantidade, setQuantidade] = useState(1);

  // Quando troca o produto aberto, volta quantidade pro padrão.
  useEffect(() => {
    if (!produto) return;
    setTamanho(null);
    setQuantidade(1);
  }, [produto]);

  if (!produto) return null;
  // Tamanho efetivo já na primeira renderização (antes era null até o
  // efeito rodar: botões piscavam "Esgotado" em produto com estoque)
  const tamanhoAtual =
    tamanho && produto.tamanhos.includes(tamanho) ? tamanho : tamanhoPadrao(produto);
  const tetoQtd = Math.min(10, produto.estoque?.[tamanhoAtual] ?? 10);
  const quantidadeAtual = Math.max(1, Math.min(quantidade, Math.max(1, tetoQtd)));

  const pct = descontoPct(produto);
  const parecidos = obterProdutos().filter(
    (outro) => outro.categoria === produto.categoria && outro.id !== produto.id
  ).slice(0, 3);

  const comprarAgora = () => {
    if (!adicionarNaSacola(produto.id, tamanhoAtual, quantidadeAtual, { silencioso: true })) return;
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
          {/* Galeria: 1 foto = bloco de sempre; 2+ ganha setas,
              miniaturas, bolinhas, swipe e teclado ←/→ */}
          <GaleriaProduto produto={produto} />
          <div className="modal-info">
            <p className="produto-categoria">
              {nomeCategoria(produto.categoria)}
              {produto.novo ? " · lançamento" : ""}
            </p>
            <h2 id="modal-nome">{produto.nome}</h2>
            <p className="avaliacao">
              {estrelas(produto.avaliacao)}{" "}
              <span>
                {(Number(produto.avaliacao) || 0).toFixed(1)} ({produto.avaliacoes ?? 0} avaliações)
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

            <p className="rotulo">Tamanho: {tamanhoAtual}</p>
            <div className="tamanhos" role="group" aria-label="Escolher tamanho">
              {produto.tamanhos.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`tamanho ${t === tamanhoAtual ? "selecionado" : ""} ${tamanhoEsgotado(produto, t) ? "esgotado" : ""}`}
                  aria-pressed={t === tamanhoAtual}
                  title={tamanhoEsgotado(produto, t) ? "Esgotado — toque pra pedir aviso" : undefined}
                  onClick={() => setTamanho(t)}
                >
                  {t}{tamanhoEsgotado(produto, t) ? " · esgotado" : ""}
                </button>
              ))}
            </div>

            {tamanhoEsgotado(produto, tamanhoAtual) && (
              <AviseMe
                produto={produto}
                tamanho={tamanhoAtual}
                sessao={sessaoConta}
                mostrarToast={mostrarToast}
              />
            )}

            <p className="rotulo">Quantidade</p>
            <div className="quantidade">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <strong>{quantidadeAtual}</strong>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQuantidade((q) => Math.min(Math.max(1, tetoQtd), q + 1))}
              >
                +
              </button>
            </div>

            <div className="modal-acoes">
              <button
                type="button"
                className="botao-adicionar"
                disabled={tamanhoEsgotado(produto, tamanhoAtual)}
                onClick={() => {
                  adicionarNaSacola(produto.id, tamanhoAtual, quantidadeAtual);
                  aoFechar();
                }}
              >
                {tamanhoEsgotado(produto, tamanhoAtual) ? "Esgotado" : "Adicionar à BAG"}
              </button>
              <button
                type="button"
                className="botao-secundario"
                disabled={tamanhoEsgotado(produto, tamanhoAtual)}
                onClick={comprarAgora}
              >
                Comprar agora
              </button>
              <BotaoFavorito
                produto={produto}
                favorito={favorito}
                aoAlternar={aoAlternarFavorito}
                comTexto
              />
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
                  <img src={urlFoto(outro.imagem)} alt={outro.nome} loading="lazy" decoding="async" />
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
