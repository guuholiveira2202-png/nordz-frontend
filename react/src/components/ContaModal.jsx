// Conta do cliente NORDZ: entrar, criar conta e ver os pedidos.
// Contrato da API (backend):
//   POST /api/conta/cadastro { nome, email, senha }
//     -> 201 { token, usuario: { id, nome, email } }; 409 = e-mail duplicado
//   POST /api/conta/login { email, senha }
//     -> { token, usuario }; 401 = credencial errada (genérico); 429 = limite
//   GET  /api/conta/me      (Authorization: Bearer <token>) -> { usuario }
//   GET  /api/conta/pedidos (Authorization: Bearer <token>)
//     -> { pedidos: [mesmo formato do rastreio] }
// A sessão fica no localStorage em "nordz-conta" ({ token, usuario });
// quem guarda o estado é o App — aqui ficam só a leitura/escrita dela
// e as telas do modal (login/cadastro e meus pedidos).
import { useCallback, useEffect, useRef, useState } from "react";
import { URL_BACKEND, formatarPreco } from "../data/produtos.js";
import { emailValido } from "../utils/checkout.js";
import PedidoDetalhe, {
  SeloStatusPedido,
  formatarDataPedido,
} from "./PedidoDetalhe.jsx";

export const CHAVE_CONTA = "nordz-conta";

// ---------- Sessão salva no navegador ----------
const sessaoValida = (valor) =>
  Boolean(
    valor &&
      typeof valor.token === "string" &&
      valor.token &&
      valor.usuario &&
      typeof valor.usuario.nome === "string" &&
      typeof valor.usuario.email === "string"
  );

export const lerSessaoConta = () => {
  try {
    const salva = JSON.parse(localStorage.getItem(CHAVE_CONTA) ?? "null");
    return sessaoValida(salva) ? salva : null;
  } catch {
    return null; // localStorage bloqueado ou JSON quebrado: deslogado
  }
};

export const salvarSessaoConta = (sessao) => {
  try {
    localStorage.setItem(CHAVE_CONTA, JSON.stringify(sessao));
  } catch { /* sem localStorage a sessão vale só nesta aba */ }
};

export const limparSessaoConta = () => {
  try {
    localStorage.removeItem(CHAVE_CONTA);
  } catch { /* idem */ }
};

export const primeiroNome = (usuario) =>
  String(usuario?.nome ?? "").trim().split(/\s+/)[0] || "Cliente";

// Mensagem amigável pra falha de rede/timeout (o Render gratuito
// dorme e pode levar ~1 minuto pra acordar).
const mensagemRede = (erro) =>
  erro?.name === "TimeoutError" || erro?.name === "AbortError"
    ? "O servidor demorou demais pra responder (ele pode estar acordando). Tente de novo em instantes."
    : "Não consegui falar com o servidor agora — ele pode estar fora do ar ou acordando. Confira sua conexão e tente de novo.";

export default function ContaModal({
  aberto,
  inicial,
  sessao,
  aoFechar,
  aoEntrar,
  aoSair,
  aoSessaoExpirada,
  aoConsultarSemLogin,
  aoMudarEnviando,
}) {
  // Vista atual: "entrar" | "criar" (abas) ou "pedidos" (área do cliente).
  // Logado já abre nos pedidos; deslogado, na aba que o App pediu.
  const [vista, setVista] = useState(() =>
    sessao ? "pedidos" : inicial?.modo === "criar" ? "criar" : "entrar"
  );
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState("");
  const [emailJaTemConta, setEmailJaTemConta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false); // guarda síncrona contra duplo envio

  const [pedidos, setPedidos] = useState(null); // null = ainda não buscou
  const [carregandoPedidos, setCarregandoPedidos] = useState(false);
  const [erroPedidos, setErroPedidos] = useState("");
  const [pedidoAberto, setPedidoAberto] = useState(null);

  const nomeRef = useRef(null);
  const emailRef = useRef(null);
  const senhaRef = useRef(null);
  const tituloRef = useRef(null);
  const voltarRef = useRef(null);
  const requisicaoRef = useRef(0); // ignora resposta de busca antiga/fechada

  const logado = Boolean(sessao?.token);
  const mostrarSemLogin = Boolean(inicial?.semLogin) && !logado;

  // Avisa o App pra ele não fechar o modal no meio do login/cadastro
  // (Esc e clique no fundo), igual ao checkout.
  useEffect(() => { aoMudarEnviando?.(enviando); }, [enviando, aoMudarEnviando]);

  useEffect(() => () => { requisicaoRef.current += 1; }, []);

  // Foco ao abrir: primeiro campo da aba, ou o título nos pedidos
  // (sem abrir o teclado do celular à toa).
  useEffect(() => {
    if (!aberto) return;
    if (vista === "pedidos") tituloRef.current?.focus();
    else if (vista === "criar") nomeRef.current?.focus();
    else emailRef.current?.focus();
    // Só na abertura (o App remonta o modal a cada abertura).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  const sessaoExpirou = useCallback(() => {
    aoSessaoExpirada?.(); // App limpa a sessão; o modal continua aberto
    setPedidos(null);
    setPedidoAberto(null);
    setVista("entrar");
    setErroGeral("Sua sessão expirou — entre de novo pra ver seus pedidos.");
    requestAnimationFrame(() => emailRef.current?.focus());
  }, [aoSessaoExpirada]);

  const buscarPedidos = useCallback(async () => {
    if (!sessao?.token) return;
    setCarregandoPedidos(true);
    setErroPedidos("");
    const minhaBusca = ++requisicaoRef.current;
    try {
      const resposta = await fetch(`${URL_BACKEND}/api/conta/pedidos`, {
        headers: { Authorization: `Bearer ${sessao.token}` },
        signal: AbortSignal.timeout(60_000),
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (minhaBusca !== requisicaoRef.current) return;
      if (resposta.status === 401) {
        sessaoExpirou();
        return;
      }
      if (!resposta.ok) {
        setErroPedidos(
          resposta.status === 429
            ? corpo.erro || "Muitas tentativas seguidas — aguarde um pouquinho e tente de novo."
            : corpo.erro || "O servidor respondeu com um erro ao buscar seus pedidos. Tente de novo em instantes."
        );
        return;
      }
      const lista = Array.isArray(corpo?.pedidos) ? corpo.pedidos : [];
      // Mais recente primeiro (se a data vier, ela manda; senão, a ordem da API).
      const ordenada = [...lista].sort((a, b) => {
        const ta = new Date(a?.criadoEm).getTime();
        const tb = new Date(b?.criadoEm).getTime();
        return Number.isNaN(ta) || Number.isNaN(tb) ? 0 : tb - ta;
      });
      setPedidos(ordenada);
    } catch (erro) {
      if (minhaBusca !== requisicaoRef.current) return;
      setErroPedidos(mensagemRede(erro));
    } finally {
      if (minhaBusca === requisicaoRef.current) setCarregandoPedidos(false);
    }
  }, [sessao?.token, sessaoExpirou]);

  // Entrou na área do cliente (abriu logado ou acabou de entrar):
  // busca os pedidos. A chave é o token: trocar de conta refaz a busca.
  useEffect(() => {
    if (aberto && vista === "pedidos" && logado) buscarPedidos();
  }, [aberto, vista, logado, buscarPedidos]);

  // Sessão caiu por fora (ex.: validação do /me no App deu 401):
  // volta pra aba Entrar em vez de mostrar a área do cliente vazia.
  useEffect(() => {
    if (aberto && vista === "pedidos" && !logado) sessaoExpirou();
  }, [aberto, vista, logado, sessaoExpirou]);

  if (!aberto) return null;

  const fechar = () => {
    if (enviandoRef.current) return;
    requisicaoRef.current += 1;
    aoFechar();
  };

  const trocarAba = (aba) => {
    if (enviando) return;
    setVista(aba);
    setErros({});
    setErroGeral("");
    setEmailJaTemConta(false);
  };

  const validarFormulario = () => {
    const novosErros = {};
    if (vista === "criar" && nome.trim().length < 2) {
      novosErros.nome = "Digite seu nome.";
    }
    if (!emailValido(email)) {
      novosErros.email = "Digite um e-mail válido, tipo voce@email.com.";
    }
    if (!senha) {
      novosErros.senha = "Digite sua senha.";
    } else if (vista === "criar" && senha.length < 6) {
      novosErros.senha = "A senha precisa de pelo menos 6 caracteres.";
    }
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) {
      (novosErros.nome ? nomeRef.current
        : novosErros.email ? emailRef.current
        : senhaRef.current)?.focus();
      return false;
    }
    return true;
  };

  const enviarFormulario = async (evento) => {
    evento.preventDefault();
    if (enviandoRef.current || !validarFormulario()) return;
    const criando = vista === "criar";
    enviandoRef.current = true;
    setEnviando(true);
    setErroGeral("");
    setEmailJaTemConta(false);
    try {
      const resposta = await fetch(
        `${URL_BACKEND}/api/conta/${criando ? "cadastro" : "login"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            criando
              ? { nome: nome.trim(), email: email.trim(), senha }
              : { email: email.trim(), senha }
          ),
          signal: AbortSignal.timeout(60_000),
        }
      );
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        if (criando && resposta.status === 409) {
          setEmailJaTemConta(true);
          setErroGeral(corpo.erro || "Esse e-mail já tem conta na NORDZ. É só entrar com ele. 👇");
        } else if (!criando && resposta.status === 401) {
          setErroGeral(corpo.erro || "E-mail ou senha incorretos. Confira e tente de novo.");
          senhaRef.current?.focus();
          senhaRef.current?.select();
        } else if (resposta.status === 429) {
          setErroGeral(corpo.erro || "Muitas tentativas seguidas — aguarde um pouquinho e tente de novo.");
        } else {
          setErroGeral(corpo.erro || "O servidor respondeu com um erro. Tente de novo em instantes.");
        }
        return;
      }
      if (!sessaoValida(corpo)) {
        setErroGeral("O servidor respondeu de um jeito inesperado. Tente de novo em instantes.");
        return;
      }
      // Entrou: o App guarda a sessão (localStorage + topo) e a tela
      // vira "Meus pedidos" aqui mesmo, sem fechar o modal.
      aoEntrar?.({ token: corpo.token, usuario: corpo.usuario }, { criada: criando });
      setSenha("");
      setMostrarSenha(false);
      setPedidos(null);
      setPedidoAberto(null);
      setVista("pedidos");
      requestAnimationFrame(() => tituloRef.current?.focus());
    } catch (erro) {
      setErroGeral(mensagemRede(erro));
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  const abrirPedido = (pedido) => {
    setPedidoAberto(pedido);
    requestAnimationFrame(() => voltarRef.current?.focus());
  };

  const voltarPraLista = () => {
    setPedidoAberto(null);
    requestAnimationFrame(() => tituloRef.current?.focus());
  };

  const titulo =
    vista === "pedidos"
      ? pedidoAberto ? "Detalhe do pedido" : "Meus pedidos"
      : vista === "criar" ? "Criar conta" : "Entrar na NORDZ";

  return (
    <div className="modal aberto" role="dialog" aria-modal="true" aria-labelledby="conta-titulo">
      <div className="modal-caixa conta-caixa">
        <button
          type="button"
          className="modal-fechar"
          aria-label="Fechar conta"
          disabled={enviando}
          onClick={fechar}
        >
          ✕
        </button>
        <div className="checkout conta">
          <div className="checkout-topo">
            <p className="microtexto">[ CONTA ] [ COLEÇÃO ÁRTICA 01 ]</p>
            <h2 id="conta-titulo" ref={tituloRef} tabIndex={-1}>
              {vista === "pedidos" ? "📦 " : "👤 "}{titulo}
            </h2>
          </div>

          {vista !== "pedidos" && (
            <>
              {inicial?.aviso && (
                <p className="checkout-aviso" role="status">{inicial.aviso}</p>
              )}

              <div className="conta-abas" role="tablist" aria-label="Entrar ou criar conta">
                <button
                  type="button"
                  role="tab"
                  id="conta-aba-entrar"
                  aria-selected={vista === "entrar"}
                  aria-controls="conta-painel"
                  className={vista === "entrar" ? "ativa" : ""}
                  onClick={() => trocarAba("entrar")}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  role="tab"
                  id="conta-aba-criar"
                  aria-selected={vista === "criar"}
                  aria-controls="conta-painel"
                  className={vista === "criar" ? "ativa" : ""}
                  onClick={() => trocarAba("criar")}
                >
                  Criar conta
                </button>
              </div>

              <form
                id="conta-painel"
                role="tabpanel"
                aria-labelledby={vista === "criar" ? "conta-aba-criar" : "conta-aba-entrar"}
                noValidate
                onSubmit={enviarFormulario}
              >
                <p className="rastreio-intro">
                  {vista === "criar"
                    ? "Crie sua conta pra acompanhar seus pedidos e finalizar a compra mais rápido. ❄️"
                    : "Entre pra acompanhar seus pedidos e finalizar a compra mais rápido. ❄️"}
                </p>
                <div className="checkout-campos conta-campos">
                  {vista === "criar" && (
                    <div className={`campo largo ${erros.nome ? "com-erro" : ""}`}>
                      <label htmlFor="conta-nome">Nome completo</label>
                      <input
                        id="conta-nome"
                        ref={nomeRef}
                        autoComplete="name"
                        placeholder="Como você quer ser chamado(a)"
                        aria-invalid={Boolean(erros.nome)}
                        aria-describedby="erro-conta-nome"
                        value={nome}
                        onChange={(evento) => {
                          setNome(evento.target.value);
                          setErros((atual) => ({ ...atual, nome: undefined }));
                        }}
                      />
                      <p className="erro-campo" id="erro-conta-nome" role="alert">
                        {erros.nome ?? ""}
                      </p>
                    </div>
                  )}
                  <div className={`campo largo ${erros.email ? "com-erro" : ""}`}>
                    <label htmlFor="conta-email">E-mail</label>
                    <input
                      id="conta-email"
                      ref={emailRef}
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="voce@email.com"
                      aria-invalid={Boolean(erros.email)}
                      aria-describedby="erro-conta-email"
                      value={email}
                      onChange={(evento) => {
                        setEmail(evento.target.value);
                        setErros((atual) => ({ ...atual, email: undefined }));
                        setEmailJaTemConta(false);
                      }}
                    />
                    <p className="erro-campo" id="erro-conta-email" role="alert">
                      {erros.email ?? ""}
                    </p>
                  </div>
                  <div className={`campo largo ${erros.senha ? "com-erro" : ""}`}>
                    <label htmlFor="conta-senha">Senha</label>
                    <div className="conta-campo-senha">
                      <input
                        id="conta-senha"
                        ref={senhaRef}
                        type={mostrarSenha ? "text" : "password"}
                        autoComplete={vista === "criar" ? "new-password" : "current-password"}
                        placeholder={vista === "criar" ? "Mínimo de 6 caracteres" : "Sua senha"}
                        aria-invalid={Boolean(erros.senha)}
                        aria-describedby="erro-conta-senha"
                        value={senha}
                        onChange={(evento) => {
                          setSenha(evento.target.value);
                          setErros((atual) => ({ ...atual, senha: undefined }));
                        }}
                      />
                      <button
                        type="button"
                        className="conta-mostrar-senha"
                        aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                        aria-pressed={mostrarSenha}
                        onClick={() => {
                          setMostrarSenha((atual) => !atual);
                          senhaRef.current?.focus();
                        }}
                      >
                        {mostrarSenha ? "🙈 Ocultar" : "👁 Mostrar"}
                      </button>
                    </div>
                    {vista === "criar" && !erros.senha && (
                      <p className="dica-campo">Mínimo de 6 caracteres.</p>
                    )}
                    <p className="erro-campo" id="erro-conta-senha" role="alert">
                      {erros.senha ?? ""}
                    </p>
                  </div>
                </div>

                {erroGeral && (
                  <p className="rastreio-erro-geral" role="alert">⚠️ {erroGeral}</p>
                )}
                {emailJaTemConta && (
                  <button
                    type="button"
                    className="conta-link"
                    onClick={() => {
                      trocarAba("entrar");
                      requestAnimationFrame(() => senhaRef.current?.focus());
                    }}
                  >
                    Entrar com esse e-mail →
                  </button>
                )}
                {enviando && (
                  <p className="rastreio-carregando" role="status" aria-live="polite">
                    <span className="rastreio-spinner" aria-hidden="true" />
                    {vista === "criar" ? "Criando sua conta…" : "Entrando…"}
                    {" "}se o servidor estiver acordando, pode levar até 1 minuto.
                  </p>
                )}

                <div className="checkout-acoes">
                  <button type="submit" className="botao-adicionar" disabled={enviando}>
                    {enviando
                      ? vista === "criar" ? "Criando conta…" : "Entrando…"
                      : vista === "criar" ? "Criar conta ❄️" : "Entrar 👤"}
                  </button>
                </div>
              </form>

              {mostrarSemLogin && (
                <div className="conta-sem-login">
                  <span aria-hidden="true">ou</span>
                  <button type="button" className="conta-link" onClick={aoConsultarSemLogin}>
                    Consultar um pedido sem login →
                  </button>
                </div>
              )}
            </>
          )}

          {vista === "pedidos" && logado && (
            <div className="conta-pedidos">
              <div className="conta-usuario">
                <div className="conta-usuario-info">
                  <span className="conta-avatar" aria-hidden="true">
                    {primeiroNome(sessao.usuario).charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{sessao.usuario.nome}</strong>
                    <span>{sessao.usuario.email}</span>
                  </div>
                </div>
                <button type="button" className="conta-sair" onClick={aoSair}>
                  Sair
                </button>
              </div>

              {pedidoAberto ? (
                <>
                  <button
                    type="button"
                    className="conta-voltar"
                    ref={voltarRef}
                    onClick={voltarPraLista}
                  >
                    ← Meus pedidos
                  </button>
                  <PedidoDetalhe pedido={pedidoAberto}>
                    <div className="checkout-acoes">
                      <button type="button" className="botao-secundario" onClick={voltarPraLista}>
                        ← Voltar pros pedidos
                      </button>
                      <button type="button" className="botao-adicionar" onClick={fechar}>
                        Continuar comprando
                      </button>
                    </div>
                  </PedidoDetalhe>
                </>
              ) : (
                <>
                  {(carregandoPedidos || (pedidos === null && !erroPedidos)) && (
                    <p className="rastreio-carregando" role="status" aria-live="polite">
                      <span className="rastreio-spinner" aria-hidden="true" />
                      Buscando seus pedidos… se o servidor estiver acordando, pode levar até 1 minuto.
                    </p>
                  )}

                  {erroPedidos && !carregandoPedidos && (
                    <>
                      <p className="rastreio-erro-geral" role="alert">⚠️ {erroPedidos}</p>
                      <div className="checkout-acoes">
                        <button type="button" className="botao-adicionar" onClick={buscarPedidos}>
                          Tentar de novo 🔎
                        </button>
                      </div>
                    </>
                  )}

                  {!carregandoPedidos && !erroPedidos && pedidos?.length === 0 && (
                    <div className="conta-vazio">
                      <div className="conta-vazio-icone" aria-hidden="true">🧊</div>
                      <h3>Nenhum pedido ainda</h3>
                      <p>
                        Quando você comprar logado(a) na sua conta, seus pedidos
                        aparecem aqui com o acompanhamento da entrega. 🚚
                      </p>
                      <button type="button" className="botao-adicionar" onClick={fechar}>
                        Ver a coleção ❄️
                      </button>
                    </div>
                  )}

                  {!carregandoPedidos && pedidos?.length > 0 && (
                    <ul className="conta-lista-pedidos" aria-label="Seus pedidos">
                      {pedidos.map((pedido, i) => (
                        <li key={`${pedido.numero ?? "pedido"}-${pedido.criadoEm ?? i}`}>
                          <button
                            type="button"
                            className="conta-pedido-card"
                            onClick={() => abrirPedido(pedido)}
                            aria-label={`Ver detalhe do pedido ${pedido.numero ?? ""}`}
                          >
                            <span className="conta-pedido-principal">
                              <strong>{pedido.numero}</strong>
                              <span>
                                {formatarDataPedido(pedido.criadoEm)
                                  ? `Feito em ${formatarDataPedido(pedido.criadoEm)}`
                                  : "Pedido na sua conta"}
                                {Array.isArray(pedido.itens) && pedido.itens.length > 0
                                  ? ` · ${pedido.itens.reduce((soma, item) => soma + (item.quantidade ?? 1), 0)} ${pedido.itens.reduce((soma, item) => soma + (item.quantidade ?? 1), 0) === 1 ? "item" : "itens"}`
                                  : ""}
                              </span>
                            </span>
                            <span className="conta-pedido-lado">
                              <SeloStatusPedido pedido={pedido} />
                              <strong className="conta-pedido-total">
                                {pedido.total != null ? formatarPreco(pedido.total) : ""}
                              </strong>
                            </span>
                            <span className="conta-pedido-seta" aria-hidden="true">›</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
