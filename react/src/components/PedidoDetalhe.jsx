// Detalhe de um pedido (resumo, previsão, código da transportadora,
// linha do tempo da entrega e itens) — compartilhado pelo rastreio
// por código (RastreioModal) e pela área do cliente (ContaModal),
// pra os dois mostrarem exatamente a mesma coisa.
// Recebe o pedido no formato do rastreio existente; os botões de
// ação de cada tela vêm como children, no fim do detalhe.
import { useEffect, useRef, useState } from "react";
import { formatarPreco, urlFoto } from "../data/produtos.js";

const dataValida = (valor) => {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
};

// "sexta-feira, 26 de dezembro de 2026" pra previsão de entrega.
const formatarPrevisao = (valor) =>
  dataValida(valor)?.toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) ?? null;

// "19/12/2026 às 13:40" pras etapas da linha do tempo.
export const formatarDataHoraPedido = (valor) => {
  const data = dataValida(valor);
  if (!data) return null;
  const dia = data.toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia} às ${hora}`;
};

// "19/12/2026" pra lista de pedidos da conta.
export const formatarDataPedido = (valor) =>
  dataValida(valor)?.toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  }) ?? null;

export const pedidoCancelado = (pedido) =>
  pedido?.status === "cancelado" || /cancel/i.test(pedido?.statusRotulo ?? "");
export const pedidoEntregue = (pedido) => pedido?.status === "entregue";

// Selo de status (🚚 em andamento, ✓ entregue, ✕ cancelado).
export function SeloStatusPedido({ pedido }) {
  const cancelado = pedidoCancelado(pedido);
  const entregue = pedidoEntregue(pedido);
  return (
    <span
      className={`rastreio-selo-status ${cancelado ? "cancelado" : ""} ${entregue ? "entregue" : ""}`}
    >
      {cancelado ? "✕ " : entregue ? "✓ " : "🚚 "}
      {pedido?.statusRotulo || pedido?.status || "Pedido recebido"}
    </span>
  );
}

const rotuloPagamento = (pagamento) => {
  if (!pagamento?.tipo) return null;
  if (pagamento.tipo === "pix") return "Pix";
  if (pagamento.tipo === "boleto") return "Boleto";
  if (pagamento.tipo === "cartao") {
    return pagamento.parcelas > 1
      ? `Cartão de crédito em ${pagamento.parcelas}x`
      : "Cartão de crédito";
  }
  return pagamento.tipo;
};

export default function PedidoDetalhe({ pedido, children }) {
  const [copiado, setCopiado] = useState(false);
  const [erroCopiar, setErroCopiar] = useState("");
  const copiadoTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(copiadoTimerRef.current), []);

  if (!pedido) return null;

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setErroCopiar("");
      clearTimeout(copiadoTimerRef.current);
      copiadoTimerRef.current = setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
      setErroCopiar("Não consegui copiar — selecione o código e copie manualmente.");
    }
  };

  const cancelado = pedidoCancelado(pedido);
  const entregue = pedidoEntregue(pedido);
  const previsao = !cancelado && !entregue
    ? formatarPrevisao(pedido.previsaoEntrega)
    : null;
  // Linha do tempo: usa as etapas do contrato; se vierem vazias,
  // cai pro histórico (só o que já aconteceu).
  const etapas = Array.isArray(pedido.etapas) && pedido.etapas.length > 0
    ? pedido.etapas
    : (Array.isArray(pedido.historico) ? pedido.historico : [])
        .filter((item) => item && typeof item === "object")
        .map((item) => ({ ...item, estado: item.estado ?? "concluida" }));
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];
  const entrega = pedido.entrega ?? {};
  const formaEntrega = [entrega.nome, entrega.prazo].filter(Boolean).join(" · ");
  const destino = [entrega.cidade, entrega.uf].filter(Boolean).join("/");
  const pagamento = rotuloPagamento(pedido.pagamento);

  return (
    <div className={`rastreio-resultado ${cancelado ? "cancelado" : ""}`} aria-live="polite">
      <div className="rastreio-resumo-topo">
        <div>
          <p className="rastreio-numero-pedido">
            Pedido <strong>{pedido.numero}</strong>
          </p>
          {formatarDataHoraPedido(pedido.criadoEm) && (
            <p className="rastreio-data-pedido">
              Feito em {formatarDataHoraPedido(pedido.criadoEm)}
              {formatarDataHoraPedido(pedido.atualizadoEm) &&
                ` · atualizado em ${formatarDataHoraPedido(pedido.atualizadoEm)}`}
            </p>
          )}
        </div>
        <SeloStatusPedido pedido={pedido} />
      </div>

      {cancelado && (
        <p className="rastreio-cancelado-aviso" role="alert">
          ❌ Este pedido foi cancelado. Se você não pediu o cancelamento,
          fale com a loja pra gente resolver.
        </p>
      )}

      {(previsao || pedido.prazoEntrega || formaEntrega) && !cancelado && (
        <div className="rastreio-previsao">
          {previsao && (
            <p>
              <span>Previsão de entrega</span>
              <strong>{previsao}</strong>
            </p>
          )}
          {!previsao && pedido.prazoEntrega && !entregue && (
            <p>
              <span>Prazo de entrega</span>
              <strong>{pedido.prazoEntrega}</strong>
            </p>
          )}
          {formaEntrega && (
            <p>
              <span>Forma de entrega</span>
              <strong>
                {formaEntrega}
                {destino ? ` — ${destino}` : ""}
              </strong>
            </p>
          )}
        </div>
      )}

      {pedido.codigoRastreio && (
        <div className="revisao-bloco rastreio-codigo">
          <h4>📦 Código da transportadora</h4>
          <div className="rastreio-codigo-linha">
            <code>{pedido.codigoRastreio}</code>
            <button
              type="button"
              className="botao-copiar-codigo"
              onClick={() => copiarCodigo(pedido.codigoRastreio)}
            >
              {copiado ? "✓ Copiado!" : "Copiar código"}
            </button>
          </div>
          <p>Use esse código no site da transportadora pra acompanhar o trajeto.</p>
        </div>
      )}
      {erroCopiar && (
        <p className="rastreio-erro-geral" role="alert">⚠️ {erroCopiar}</p>
      )}

      {etapas.length > 0 && (
        <ol className="rastreio-linha-tempo" aria-label="Etapas da entrega">
          {etapas.map((etapa, i) => {
            const estado = ["concluida", "atual", "pendente"].includes(etapa.estado)
              ? etapa.estado
              : "pendente";
            const quando = formatarDataHoraPedido(etapa.em);
            return (
              <li key={`${etapa.status ?? etapa.titulo ?? i}-${i}`} className={`rastreio-etapa ${estado}`}>
                <span className="rastreio-marcador" aria-hidden="true">
                  {estado === "concluida" ? "✓" : estado === "atual" ? "●" : "○"}
                </span>
                <div className="rastreio-etapa-texto">
                  <strong>
                    {etapa.titulo || etapa.status}
                    {estado === "atual" && <span className="rastreio-etapa-agora">agora</span>}
                  </strong>
                  {etapa.descricao && <p>{etapa.descricao}</p>}
                  {quando && <p className="rastreio-etapa-data">{quando}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {(itens.length > 0 || pagamento || pedido.total != null) && (
        <div className="revisao-bloco">
          {itens.length > 0 && (
            <>
              <h4>📦 Itens do pedido</h4>
              <div className="rastreio-itens">
                {itens.map((item, i) => (
                  <div className="rastreio-item" key={`${item.nome}-${item.tamanho}-${i}`}>
                    {item.imagem && <img src={urlFoto(item.imagem)} alt="" loading="lazy" decoding="async" />}
                    <div className="info">
                      <strong>{item.nome}</strong>
                      <span>
                        {item.tamanho ? `Tam. ${item.tamanho} · ` : ""}
                        {item.quantidade ?? 1}x
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {pagamento && (
            <div className="resumo-linha">
              <span>Pagamento</span>
              <strong>{pagamento}</strong>
            </div>
          )}
          {pedido.total != null && (
            <div className="resumo-linha resumo-total">
              <span>Total</span>
              <strong>{formatarPreco(pedido.total)}</strong>
            </div>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
