// Rastreio de entrega: consulta o pedido no backend pelo número
// + e-mail/telefone usados na compra (sem precisar de conta).
// Contrato: POST {URL_BACKEND}/api/pedidos/rastreio { numero, contato }
// 200 = dados do pedido; 404 = não encontrado (erro genérico);
// 429 = muitas tentativas. Backend fora do ar = mensagem clara,
// sem fingir que o pedido não existe.
import { useEffect, useRef, useState } from "react";
import { URL_BACKEND, formatarPreco, urlFoto } from "../data/produtos.js";
import { emailValido, soDigitos } from "../utils/checkout.js";

// Aceita "123456", "NORDZ-123456" (e variações de espaço/caixa)
// e devolve sempre no formato oficial "NORDZ-123456".
const normalizarNumero = (valor) => {
  const limpo = String(valor ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  const achado = limpo.match(/^(?:NORDZ)?(\d{6})$/);
  return achado ? `NORDZ-${achado[1]}` : null;
};

// Contato válido: e-mail ou telefone com DDD (10/11 dígitos,
// com ou sem o +55 na frente).
const contatoValido = (valor) => {
  const texto = String(valor ?? "").trim();
  if (emailValido(texto)) return true;
  const digitos = soDigitos(texto).replace(/^55(?=\d{10,11}$)/, "");
  return digitos.length === 10 || digitos.length === 11;
};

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
const formatarDataHora = (valor) => {
  const data = dataValida(valor);
  if (!data) return null;
  const dia = data.toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia} às ${hora}`;
};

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

export default function RastreioModal({ aberto, inicial, aoFechar }) {
  const [numero, setNumero] = useState(inicial?.numero ?? "");
  const [contato, setContato] = useState(inicial?.contato ?? "");
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const numeroRef = useRef(null);
  const tituloRef = useRef(null);
  const consultaRef = useRef(0); // ignora resposta de consulta antiga/fechada
  const copiadoTimerRef = useRef(null);

  const demonstracao = Boolean(inicial?.demonstracao);

  // Foco inicial: no campo do número; se já vai consultar sozinho
  // (vindo da confirmação), no título — sem abrir o teclado à toa.
  useEffect(() => {
    if (!aberto) return;
    if (inicial?.consultar) tituloRef.current?.focus();
    else numeroRef.current?.focus();
    // Só na abertura (o App remonta o modal a cada abertura).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  useEffect(() => () => {
    consultaRef.current += 1; // desmontou: resposta atrasada não mexe em nada
    clearTimeout(copiadoTimerRef.current);
  }, []);

  const consultar = async (numeroBruto, contatoBruto) => {
    const numeroNormalizado = normalizarNumero(numeroBruto);
    const contatoLimpo = String(contatoBruto ?? "").trim();
    const novosErros = {};
    if (!numeroNormalizado) {
      novosErros.numero = "Digite o número do pedido, tipo NORDZ-123456 (ou só os 6 números).";
    }
    if (!contatoValido(contatoLimpo)) {
      novosErros.contato = "Digite o e-mail ou o telefone com DDD usados na compra.";
    }
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) {
      (novosErros.numero ? numeroRef.current : document.getElementById("rastreio-contato"))
        ?.focus();
      return;
    }
    setNumero(numeroNormalizado);
    setErroGeral("");
    setResultado(null);
    setCarregando(true);
    const minhaConsulta = ++consultaRef.current;
    try {
      // 60s: o backend publicado (Render gratuito) dorme sem uso
      // e pode levar ~1 minuto pra acordar.
      const resposta = await fetch(`${URL_BACKEND}/api/pedidos/rastreio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numero: numeroNormalizado, contato: contatoLimpo }),
        signal: AbortSignal.timeout(60_000),
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (minhaConsulta !== consultaRef.current) return;
      if (!resposta.ok) {
        if (resposta.status === 404) {
          setErroGeral(
            corpo.erro ||
              "Não encontramos esse pedido. Confira o número e o e-mail/telefone usados na compra."
          );
        } else if (resposta.status === 429) {
          setErroGeral(
            corpo.erro || "Muitas tentativas seguidas — aguarde um pouquinho e tente de novo."
          );
        } else {
          setErroGeral(corpo.erro || "O servidor respondeu com um erro. Tente de novo em instantes.");
        }
        return;
      }
      if (!corpo?.numero) {
        setErroGeral("O servidor respondeu de um jeito inesperado. Tente de novo em instantes.");
        return;
      }
      setResultado(corpo);
    } catch (erro) {
      if (minhaConsulta !== consultaRef.current) return;
      setErroGeral(
        erro?.name === "TimeoutError" || erro?.name === "AbortError"
          ? "O servidor demorou demais pra responder (ele pode estar acordando). Tente de novo em instantes."
          : "Não consegui falar com o servidor agora — ele pode estar fora do ar ou acordando. Confira sua conexão e tente de novo."
      );
    } finally {
      if (minhaConsulta === consultaRef.current) setCarregando(false);
    }
  };

  // Vindo da confirmação de pedido salvo no servidor: já consulta.
  useEffect(() => {
    if (aberto && inicial?.consultar && !demonstracao) {
      consultar(inicial.numero, inicial.contato);
    }
    // Só na abertura (o App remonta o modal a cada abertura).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  if (!aberto) return null;

  const fechar = () => {
    consultaRef.current += 1; // cancela o efeito de uma consulta em andamento
    aoFechar();
  };

  const consultarOutro = () => {
    setResultado(null);
    setNumero("");
    setContato("");
    setErros({});
    setErroGeral("");
    requestAnimationFrame(() => numeroRef.current?.focus());
  };

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      clearTimeout(copiadoTimerRef.current);
      copiadoTimerRef.current = setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
      setErroGeral("Não consegui copiar — selecione o código e copie manualmente.");
    }
  };

  const cancelado =
    resultado?.status === "cancelado" || /cancel/i.test(resultado?.statusRotulo ?? "");
  const entregue = resultado?.status === "entregue";
  const previsao = resultado && !cancelado && !entregue
    ? formatarPrevisao(resultado.previsaoEntrega)
    : null;
  // Linha do tempo: usa as etapas do contrato; se vierem vazias,
  // cai pro histórico (só o que já aconteceu).
  const etapas = Array.isArray(resultado?.etapas) && resultado.etapas.length > 0
    ? resultado.etapas
    : (Array.isArray(resultado?.historico) ? resultado.historico : [])
        .filter((item) => item && typeof item === "object")
        .map((item) => ({ ...item, estado: item.estado ?? "concluida" }));
  const itens = Array.isArray(resultado?.itens) ? resultado.itens : [];
  const entrega = resultado?.entrega ?? {};
  const formaEntrega = [entrega.nome, entrega.prazo].filter(Boolean).join(" · ");
  const destino = [entrega.cidade, entrega.uf].filter(Boolean).join("/");
  const pagamento = rotuloPagamento(resultado?.pagamento);

  return (
    <div className="modal aberto" role="dialog" aria-modal="true" aria-labelledby="rastreio-titulo">
      <div className="modal-caixa rastreio-caixa">
        <button type="button" className="modal-fechar" aria-label="Fechar rastreio" onClick={fechar}>
          ✕
        </button>
        <div className="checkout rastreio">
          <div className="checkout-topo">
            <p className="microtexto">[ RASTREIO ] [ COLEÇÃO ÁRTICA 01 ]</p>
            <h2 id="rastreio-titulo" ref={tituloRef} tabIndex={-1}>🚚 Acompanhar entrega</h2>
          </div>

          {demonstracao && !resultado && (
            <p className="checkout-aviso" role="status">
              🧪 <strong>Modo demonstração:</strong> esse pedido foi gerado só neste navegador
              e não foi salvo no servidor, então ele ainda não aparece no rastreio. Guarde o
              número <strong>{numero}</strong> — com a loja ligada ao servidor, o rastreio
              funciona com o número + e-mail da compra.
            </p>
          )}

          {!resultado && (
            <form
              noValidate
              onSubmit={(evento) => {
                evento.preventDefault();
                if (!carregando) consultar(numero, contato);
              }}
            >
              <p className="rastreio-intro">
                Digite o número do pedido e o e-mail ou telefone usados na compra
                pra ver onde sua entrega está.
              </p>
              <div className="checkout-campos">
                <div className={`campo ${erros.numero ? "com-erro" : ""}`}>
                  <label htmlFor="rastreio-numero">Número do pedido</label>
                  <input
                    id="rastreio-numero"
                    ref={numeroRef}
                    placeholder="NORDZ-123456"
                    autoComplete="off"
                    autoCapitalize="characters"
                    aria-invalid={Boolean(erros.numero)}
                    aria-describedby="erro-rastreio-numero"
                    value={numero}
                    onChange={(evento) => {
                      setNumero(evento.target.value);
                      setErros((atual) => ({ ...atual, numero: undefined }));
                    }}
                    onBlur={() => {
                      const normalizado = normalizarNumero(numero);
                      if (normalizado) setNumero(normalizado);
                    }}
                  />
                  <p className="dica-campo">Pode digitar só os 6 números, se preferir.</p>
                  <p className="erro-campo" id="erro-rastreio-numero" role="alert">
                    {erros.numero ?? ""}
                  </p>
                </div>
                <div className={`campo ${erros.contato ? "com-erro" : ""}`}>
                  <label htmlFor="rastreio-contato">E-mail ou telefone da compra</label>
                  <input
                    id="rastreio-contato"
                    type="text"
                    placeholder="voce@email.com ou (11) 99999-9999"
                    autoComplete="email"
                    aria-invalid={Boolean(erros.contato)}
                    aria-describedby="erro-rastreio-contato"
                    value={contato}
                    onChange={(evento) => {
                      setContato(evento.target.value);
                      setErros((atual) => ({ ...atual, contato: undefined }));
                    }}
                  />
                  <p className="erro-campo" id="erro-rastreio-contato" role="alert">
                    {erros.contato ?? ""}
                  </p>
                </div>
              </div>

              {erroGeral && (
                <p className="rastreio-erro-geral" role="alert">⚠️ {erroGeral}</p>
              )}
              {carregando && (
                <p className="rastreio-carregando" role="status" aria-live="polite">
                  <span className="rastreio-spinner" aria-hidden="true" />
                  Consultando seu pedido… se o servidor estiver acordando, pode levar até 1 minuto.
                </p>
              )}

              <div className="checkout-acoes">
                <button type="submit" className="botao-adicionar" disabled={carregando}>
                  {carregando ? "Consultando…" : "Rastrear pedido 🔎"}
                </button>
              </div>
            </form>
          )}

          {resultado && (
            <div className={`rastreio-resultado ${cancelado ? "cancelado" : ""}`} aria-live="polite">
              <div className="rastreio-resumo-topo">
                <div>
                  <p className="rastreio-numero-pedido">
                    Pedido <strong>{resultado.numero}</strong>
                  </p>
                  {formatarDataHora(resultado.criadoEm) && (
                    <p className="rastreio-data-pedido">
                      Feito em {formatarDataHora(resultado.criadoEm)}
                      {formatarDataHora(resultado.atualizadoEm) &&
                        ` · atualizado em ${formatarDataHora(resultado.atualizadoEm)}`}
                    </p>
                  )}
                </div>
                <span
                  className={`rastreio-selo-status ${cancelado ? "cancelado" : ""} ${entregue ? "entregue" : ""}`}
                >
                  {cancelado ? "✕ " : entregue ? "✓ " : "🚚 "}
                  {resultado.statusRotulo || resultado.status}
                </span>
              </div>

              {cancelado && (
                <p className="rastreio-cancelado-aviso" role="alert">
                  ❌ Este pedido foi cancelado. Se você não pediu o cancelamento,
                  fale com a loja pra gente resolver.
                </p>
              )}

              {(previsao || resultado.prazoEntrega || formaEntrega) && !cancelado && (
                <div className="rastreio-previsao">
                  {previsao && (
                    <p>
                      <span>Previsão de entrega</span>
                      <strong>{previsao}</strong>
                    </p>
                  )}
                  {!previsao && resultado.prazoEntrega && !entregue && (
                    <p>
                      <span>Prazo de entrega</span>
                      <strong>{resultado.prazoEntrega}</strong>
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

              {resultado.codigoRastreio && (
                <div className="revisao-bloco rastreio-codigo">
                  <h4>📦 Código da transportadora</h4>
                  <div className="rastreio-codigo-linha">
                    <code>{resultado.codigoRastreio}</code>
                    <button
                      type="button"
                      className="botao-copiar-codigo"
                      onClick={() => copiarCodigo(resultado.codigoRastreio)}
                    >
                      {copiado ? "✓ Copiado!" : "Copiar código"}
                    </button>
                  </div>
                  <p>Use esse código no site da transportadora pra acompanhar o trajeto.</p>
                </div>
              )}
              {erroGeral && (
                <p className="rastreio-erro-geral" role="alert">⚠️ {erroGeral}</p>
              )}

              {etapas.length > 0 && (
                <ol className="rastreio-linha-tempo" aria-label="Etapas da entrega">
                  {etapas.map((etapa, i) => {
                    const estado = ["concluida", "atual", "pendente"].includes(etapa.estado)
                      ? etapa.estado
                      : "pendente";
                    const quando = formatarDataHora(etapa.em);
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

              {itens.length > 0 && (
                <div className="revisao-bloco">
                  <h4>📦 Itens do pedido</h4>
                  <div className="rastreio-itens">
                    {itens.map((item, i) => (
                      <div className="rastreio-item" key={`${item.nome}-${item.tamanho}-${i}`}>
                        {item.imagem && <img src={urlFoto(item.imagem)} alt="" loading="lazy" />}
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
                  {pagamento && (
                    <div className="resumo-linha">
                      <span>Pagamento</span>
                      <strong>{pagamento}</strong>
                    </div>
                  )}
                  {resultado.total != null && (
                    <div className="resumo-linha resumo-total">
                      <span>Total</span>
                      <strong>{formatarPreco(resultado.total)}</strong>
                    </div>
                  )}
                </div>
              )}

              <div className="checkout-acoes">
                <button type="button" className="botao-secundario" onClick={consultarOutro}>
                  🔎 Consultar outro pedido
                </button>
                <button type="button" className="botao-adicionar" onClick={fechar}>
                  Continuar comprando
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
