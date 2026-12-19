// "Avise-me quando voltar": tamanho esgotado no modal do produto.
// Pede nome (opcional) e e-mail — pré-preenchidos se estiver logado —
// e cadastra o aviso no backend:
//   POST /api/produtos/:id/avise-me { tamanho, email, nome }
//   (Authorization: Bearer <token> quando logado)
// O retorno aparece aqui mesmo e no toast da loja.
import { useEffect, useRef, useState } from "react";
import { URL_BACKEND } from "../data/produtos.js";
import { emailValido } from "../utils/checkout.js";

export default function AviseMe({ produto, tamanho, sessao, mostrarToast }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(sessao?.usuario?.nome ?? "");
  const [email, setEmail] = useState(sessao?.usuario?.email ?? "");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const emailRef = useRef(null);

  // Trocou de produto/tamanho (ou logou): formulário recomeça,
  // já com os dados da conta se houver.
  useEffect(() => {
    setAberto(false);
    setErro("");
    setSucesso("");
    setNome(sessao?.usuario?.nome ?? "");
    setEmail(sessao?.usuario?.email ?? "");
  }, [produto?.id, tamanho, sessao?.usuario?.nome, sessao?.usuario?.email]);

  if (!produto || !tamanho) return null;

  const enviar = async (evento) => {
    evento.preventDefault();
    if (enviandoRef.current) return;
    if (!emailValido(email)) {
      setErro("Digite um e-mail válido, tipo voce@email.com.");
      emailRef.current?.focus();
      return;
    }
    enviandoRef.current = true;
    setEnviando(true);
    setErro("");
    try {
      const resposta = await fetch(
        `${URL_BACKEND}/api/produtos/${encodeURIComponent(produto.id)}/avise-me`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(sessao?.token ? { Authorization: `Bearer ${sessao.token}` } : {}),
          },
          body: JSON.stringify({
            tamanho,
            email: email.trim(),
            nome: nome.trim(),
          }),
          signal: AbortSignal.timeout(60_000),
        }
      );
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        // Erro do servidor como ele veio
        const mensagem =
          corpo.erro || "Não consegui cadastrar o aviso agora. Tente de novo em instantes.";
        setErro(mensagem);
        mostrarToast?.(`⚠️ ${mensagem}`);
        return;
      }
      const mensagem =
        (typeof corpo.mensagem === "string" && corpo.mensagem) ||
        `Pronto! Avisaremos ${email.trim()} quando o tamanho ${tamanho} de ${produto.nome} voltar. 🔔`;
      setSucesso(mensagem);
      setAberto(false);
      mostrarToast?.(`🔔 ${mensagem}`);
    } catch (falha) {
      const mensagem =
        falha?.name === "TimeoutError" || falha?.name === "AbortError"
          ? "O servidor demorou demais pra responder (ele pode estar acordando). Tente de novo em instantes."
          : "Não consegui falar com o servidor agora — confira sua conexão e tente de novo.";
      setErro(mensagem);
      mostrarToast?.(`⚠️ ${mensagem}`);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  return (
    <div className="avise-me">
      <p className="avise-me-texto">
        😕 O tamanho <strong>{tamanho}</strong> está esgotado no momento.
      </p>
      {sucesso ? (
        <p className="avise-me-sucesso" role="status">✅ {sucesso}</p>
      ) : !aberto ? (
        <button
          type="button"
          className="botao-avise-me"
          onClick={() => {
            setAberto(true);
            requestAnimationFrame(() => emailRef.current?.focus());
          }}
        >
          🔔 Avise-me quando voltar
        </button>
      ) : (
        <form className="avise-me-form" noValidate onSubmit={enviar}>
          <div className="campo">
            <label htmlFor={`avise-nome-${produto.id}`}>Nome <span className="opcional">(opcional)</span></label>
            <input
              id={`avise-nome-${produto.id}`}
              autoComplete="name"
              placeholder="Como você quer ser chamado(a)"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
            />
          </div>
          <div className={`campo ${erro ? "com-erro" : ""}`}>
            <label htmlFor={`avise-email-${produto.id}`}>E-mail</label>
            <input
              id={`avise-email-${produto.id}`}
              ref={emailRef}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="voce@email.com"
              aria-invalid={Boolean(erro)}
              value={email}
              onChange={(evento) => {
                setEmail(evento.target.value);
                setErro("");
              }}
            />
            <p className="erro-campo" role="alert">{erro}</p>
          </div>
          {erro && <p className="avise-me-erro" role="alert">⚠️ {erro}</p>}
          <div className="avise-me-acoes">
            <button type="submit" className="botao-avise-me" disabled={enviando}>
              {enviando ? "Cadastrando…" : "🔔 Avise-me quando voltar"}
            </button>
            <button
              type="button"
              className="avise-me-cancelar"
              disabled={enviando}
              onClick={() => setAberto(false)}
            >
              Cancelar
            </button>
          </div>
          {enviando && (
            <p className="avise-me-texto" role="status">
              Cadastrando seu aviso… se o servidor estiver acordando, pode levar até 1 minuto.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
