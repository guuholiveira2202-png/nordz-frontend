// Sacola lateral (drawer): itens, cupom, frete grátis e resumo.
// Lê tudo do CarrinhoContext — nenhum cálculo mora aqui.
import { useState } from "react";
import {
  FRETE_GRATIS_A_PARTIR_DE,
  formatarPreco,
  nomeCategoria,
  produtoPorId,
  urlFoto,
} from "../data/produtos.js";
import { useCarrinho } from "../context/CarrinhoContext.jsx";

export default function CartDrawer({ aoFinalizar }) {
  const {
    sacola,
    cupomAplicado,
    carrinhoAberto,
    setCarrinhoAberto,
    mudarQuantidade,
    removerDaSacola,
    aplicarCupom,
    removerCupom,
    subtotal,
    desconto,
    frete,
    total,
  } = useCarrinho();

  const [campoCupom, setCampoCupom] = useState("");
  const [mensagemCupom, setMensagemCupom] = useState(null); // { texto, tipo }
  const [aplicandoCupom, setAplicandoCupom] = useState(false);

  const fechar = () => setCarrinhoAberto(false);
  const baseFrete = subtotal - desconto;
  const faltaFrete = FRETE_GRATIS_A_PARTIR_DE - baseFrete;
  const pctFrete = Math.min(100, (baseFrete / FRETE_GRATIS_A_PARTIR_DE) * 100);

  const enviarCupom = async (evento) => {
    evento.preventDefault();
    if (aplicandoCupom) return;
    setAplicandoCupom(true);
    try {
      const resultado = await aplicarCupom(campoCupom);
      setMensagemCupom(
        resultado.ok
          ? {
              texto: `🎉 Cupom ${campoCupom.trim().toUpperCase()} aplicado: ${resultado.descontoPct}% OFF no subtotal.`,
              tipo: "sucesso",
            }
          : { texto: resultado.erro, tipo: "erro" }
      );
    } finally {
      setAplicandoCupom(false);
    }
  };

  return (
    <aside
      className={`carrinho ${carrinhoAberto ? "aberto" : ""}`}
      aria-label="Sacola de compras"
      aria-hidden={!carrinhoAberto}
    >
      <div className="carrinho-topo">
        <h2>Shopping Bag</h2>
        <button type="button" className="carrinho-fechar" onClick={fechar} aria-label="Fechar sacola">
          ✕
        </button>
      </div>

      <div className="carrinho-corpo">
        <div className="frete-progresso">
          {sacola.length === 0 ? (
            <>🚚 Frete grátis em compras a partir de <strong>{formatarPreco(FRETE_GRATIS_A_PARTIR_DE)}</strong>.</>
          ) : frete === 0 ? (
            <>
              🎉 Você ganhou <strong>frete grátis</strong>!
              <div className="frete-barra"><span style={{ width: "100%" }} /></div>
            </>
          ) : (
            <>
              Faltam <strong>{formatarPreco(faltaFrete)}</strong> pra você ganhar frete grátis.
              <div className="frete-barra"><span style={{ width: `${pctFrete}%` }} /></div>
            </>
          )}
        </div>

        {sacola.length === 0 ? (
          <div className="carrinho-vazio">
            <div className="icone">🛍️</div>
            <h3>Sua BAG está vazia</h3>
            <p>
              Escolha uma peça da coleção.
              <br />
              Frete grátis a partir de {formatarPreco(FRETE_GRATIS_A_PARTIR_DE)}.
            </p>
          </div>
        ) : (
          sacola.map((item) => {
            const p = produtoPorId(item.id);
            if (!p) return null; // produto saiu do catálogo: não derruba a sacola
            const noTeto = p.estoque?.[item.tamanho] !== undefined &&
              item.quantidade >= p.estoque[item.tamanho];
            return (
              <div className="item-carrinho" key={`${item.id}-${item.tamanho}`}>
                <img src={urlFoto(p.imagem)} alt={p.nome} loading="lazy" decoding="async" />
                <div className="item-info">
                  <h3>{p.nome}</h3>
                  <p className="item-detalhe">
                    {nomeCategoria(p.categoria)} · Tamanho {item.tamanho} ·{" "}
                    {formatarPreco(p.preco)} cada
                  </p>
                  <div className="item-linha">
                    <span className="item-qtd">
                      <button
                        type="button"
                        aria-label="Diminuir"
                        onClick={() => mudarQuantidade(item.id, item.tamanho, -1)}
                      >
                        −
                      </button>
                      <strong>{item.quantidade}</strong>
                      <button
                        type="button"
                        aria-label="Aumentar"
                        disabled={noTeto}
                        title={noTeto ? "Quantidade máxima em estoque" : undefined}
                        onClick={() => mudarQuantidade(item.id, item.tamanho, 1)}
                      >
                        +
                      </button>
                    </span>
                    <strong>{formatarPreco(p.preco * item.quantidade)}</strong>
                  </div>
                  <button
                    type="button"
                    className="item-remover"
                    onClick={() => removerDaSacola(item.id, item.tamanho)}
                  >
                    Remover
                  </button>
                </div>
              </div>
            );
          })
        )}

        <form className="cupom" onSubmit={enviarCupom}>
          <input
            type="text"
            placeholder="Cupom de desconto"
            aria-label="Cupom de desconto"
            value={campoCupom}
            onChange={(evento) => setCampoCupom(evento.target.value)}
          />
          <button type="submit" disabled={aplicandoCupom}>
            {aplicandoCupom ? "Validando…" : "Aplicar"}
          </button>
        </form>
        {mensagemCupom && (
          <p id="mensagem-cupom" className={mensagemCupom.tipo} role="status">
            {mensagemCupom.texto}
          </p>
        )}

        <div className="resumo">
          <div className="resumo-linha">
            <span>Subtotal</span>
            <strong>{formatarPreco(subtotal)}</strong>
          </div>
          {desconto > 0 && (
            <div className="resumo-linha desconto">
              <span>
                Desconto ({cupomAplicado}){" "}
                <button
                  type="button"
                  className="item-remover"
                  onClick={() => { removerCupom(); setMensagemCupom(null); }}
                >
                  remover
                </button>
              </span>
              <strong>− {formatarPreco(desconto)}</strong>
            </div>
          )}
          <div className={`resumo-linha ${sacola.length > 0 && frete === 0 ? "frete-gratis" : ""}`}>
            <span>Frete estimado</span>
            <strong>{sacola.length === 0 ? "—" : frete === 0 ? "GRÁTIS" : formatarPreco(frete)}</strong>
          </div>
          <div className="resumo-linha resumo-total">
            <span>Total</span>
            <strong>{formatarPreco(total)}</strong>
          </div>
          {total > 0 && (
            <p className="resumo-parcelas">
              ou em até 10x de {formatarPreco(total / 10)} sem juros
            </p>
          )}
        </div>
      </div>

      <div className="carrinho-rodape">
        <button
          type="button"
          id="botao-finalizar"
          disabled={sacola.length === 0}
          onClick={aoFinalizar}
        >
          Finalizar compra →
        </button>
        <button type="button" id="botao-continuar" onClick={fechar}>
          Continuar comprando
        </button>
      </div>
    </aside>
  );
}
