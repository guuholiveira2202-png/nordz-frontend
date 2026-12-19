// Checkout em etapas: Dados → Entrega → Pagamento → Revisão.
// SIMULAÇÃO: nenhum pagamento real. Ao confirmar, tenta enviar o
// pedido pro backend local (localhost:3333); se estiver desligado,
// gera a confirmação aqui mesmo (modo demonstração).
import { useEffect, useMemo, useRef, useState } from "react";
import { URL_BACKEND, formatarPreco, produtoPorId, urlFoto } from "../data/produtos.js";
import { useCarrinho } from "../context/CarrinhoContext.jsx";
import {
  DESCONTO_PIX,
  ETAPAS_CHECKOUT,
  OPCOES_FRETE,
  PARCELA_MINIMA,
  UFS,
  bandeiraCartao,
  calcularCheckout,
  codigoBoletoSimulado,
  codigoPixSimulado,
  enviarPedidoBackend,
  formatarData,
  mascaraCartao,
  mascaraCep,
  mascaraCpf,
  mascaraCvv,
  mascaraTelefone,
  mascaraValidade,
  opcoesParcelas,
  soDigitos,
  somarDiasUteis,
  validarEtapaCheckout,
} from "../utils/checkout.js";

// Pedido de cliente logado: mesmo envio do enviarPedidoBackend,
// mas com o token da conta — é assim que o pedido entra em
// "Meus pedidos". Devolve também o status pra tratar sessão
// expirada (401) sem perder a compra.
const enviarPedidoAutorizado = async (pedido, token) => {
  try {
    const resposta = await fetch(`${URL_BACKEND}/api/pedidos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(pedido),
      signal: AbortSignal.timeout(60_000),
    });
    if (!resposta.ok) {
      const corpo = await resposta.json().catch(() => ({}));
      return {
        erroServidor: corpo.erro || "O servidor recusou o pedido.",
        status: resposta.status,
      };
    }
    return await resposta.json();
  } catch {
    return null; // backend desligado: modo demonstração local
  }
};

const DADOS_INICIAIS = { nome: "", email: "", telefone: "", cpf: "" };
const ENTREGA_INICIAL = {
  cep: "", endereco: "", numero: "", complemento: "",
  bairro: "", cidade: "", uf: "", freteId: "padrao",
};
const PAGAMENTO_INICIAL = {
  tipo: "pix", parcelas: 1, numero: "", nomeCartao: "", validade: "", cvv: "",
};

// QR "de mentirinha": grade de quadradinhos gerada do código,
// só pra ilustrar onde o QR de verdade ficaria.
function QrSimulado({ codigo }) {
  const celulas = useMemo(() => {
    let semente = [...codigo].reduce((s, c) => s + c.charCodeAt(0), 0);
    const proximo = () => {
      semente = (semente * 1103515245 + 12345) % 2147483648;
      return semente / 2147483648;
    };
    return Array.from({ length: 225 }, (_, i) => {
      const x = i % 15;
      const y = Math.floor(i / 15);
      const canto = (x < 4 && y < 4) || (x > 10 && y < 4) || (x < 4 && y > 10);
      return canto ? x % 3 !== 1 || y % 3 !== 1 : proximo() > 0.52;
    });
  }, [codigo]);
  return (
    <div className="qr-simulado" aria-hidden="true">
      {celulas.map((cheio, i) => (
        <span key={i} className={cheio ? "cheio" : ""} />
      ))}
    </div>
  );
}

// Campo com label, máscara opcional e erro amigável embaixo.
function Campo({ id, rotulo, erro, opcional, dica, largo, ...props }) {
  return (
    <div className={`campo ${largo ? "largo" : ""} ${erro ? "com-erro" : ""}`}>
      <label htmlFor={`checkout-${id}`}>
        {rotulo}
        {opcional && <span className="opcional"> (opcional)</span>}
      </label>
      <input
        id={`checkout-${id}`}
        name={id}
        aria-invalid={Boolean(erro)}
        aria-describedby={`erro-${id}`}
        {...props}
      />
      {dica && <p className="dica-campo">{dica}</p>}
      <p className="erro-campo" id={`erro-${id}`} role="alert">{erro ?? ""}</p>
    </div>
  );
}

export default function CheckoutModal({ aberto, aoFechar, aoMudarEnviando, aoAcompanharEntrega, contaSessao, aoSessaoExpirada }) {
  const {
    sacola, cupomAplicado, subtotal, desconto,
    limparSacola, mostrarToast,
  } = useCarrinho();

  const [etapa, setEtapa] = useState(0);
  const [etapasValidadas, setEtapasValidadas] = useState(() => new Set());
  const [dados, setDados] = useState(DADOS_INICIAIS);
  const [entrega, setEntrega] = useState(ENTREGA_INICIAL);
  const [pagamento, setPagamento] = useState(PAGAMENTO_INICIAL);
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false); // guarda síncrona contra duplo envio
  const [pedido, setPedido] = useState(null); // confirmação
  const painelRef = useRef(null);

  const totais = useMemo(
    () => calcularCheckout({
      subtotal, desconto,
      freteId: entrega.freteId, tipoPagamento: pagamento.tipo,
    }),
    [subtotal, desconto, entrega.freteId, pagamento.tipo]
  );
  const { descontoPix, frete, total, opcaoFrete } = totais;
  // Parcelas são do total no CARTÃO (sem o desconto do Pix): usar o
  // total do Pix mostrava menos parcelas e valor errado no cartão.
  const totalCartao = calcularCheckout({
    subtotal, desconto, freteId: entrega.freteId, tipoPagamento: "cartao",
  }).total;
  const parcelasOpcoes = opcoesParcelas(totalCartao);
  const freteGratisPadrao = subtotal - desconto >= 299;

  // Ao abrir: volta pra primeira etapa e limpa a confirmação antiga
  // (os dados digitados ficam guardados se fechar e reabrir).
  useEffect(() => {
    if (aberto) {
      setEtapa(0);
      setErros({});
      setPedido(null);
    }
  }, [aberto]);

  // Logado: nome/e-mail já vêm preenchidos da conta. Só sobrescreve
  // campo vazio — ou quando a conta trocou (não vaza dado de quem
  // comprou antes neste navegador pra próxima pessoa).
  const contaPreenchidaRef = useRef(null);
  useEffect(() => {
    if (!contaSessao?.usuario) {
      // Saiu da conta: não deixa nome/e-mail dela preenchidos
      // pra próxima pessoa que usar este navegador.
      if (!aberto && contaPreenchidaRef.current) {
        const emailConta = contaPreenchidaRef.current;
        contaPreenchidaRef.current = null;
        setDados((atual) =>
          atual.email === emailConta ? { ...atual, nome: "", email: "" } : atual
        );
      }
      return;
    }
    if (!aberto) return;
    const { nome, email } = contaSessao.usuario;
    const trocouConta = contaPreenchidaRef.current !== email;
    contaPreenchidaRef.current = email;
    setDados((atual) => ({
      ...atual,
      nome: trocouConta || !atual.nome ? nome : atual.nome,
      email: trocouConta || !atual.email ? email : atual.email,
    }));
  }, [aberto, contaSessao]);

  // Foco no primeiro campo de cada etapa (acessibilidade)
  useEffect(() => {
    if (aberto && !pedido) {
      painelRef.current
        ?.querySelector(".checkout-painel input, .checkout-painel select, .checkout-painel button")
        ?.focus();
    }
  }, [aberto, etapa, pedido]);

  // Frete/sacola mudou e a parcela escolhida ficou inválida
  // (abaixo do mínimo): volta pra maior válida em vez de o backend recusar.
  useEffect(() => {
    const validas = opcoesParcelas(totalCartao).map((o) => o.quantidade);
    setPagamento((atual) =>
      validas.includes(atual.parcelas)
        ? atual
        : { ...atual, parcelas: validas.at(-1) });
  }, [totalCartao]);

  useEffect(() => { aoMudarEnviando?.(enviando); }, [enviando, aoMudarEnviando]);

  if (!aberto) return null;

  const limparErro = (campo) =>
    setErros((atual) => {
      if (!atual[campo]) return atual;
      const { [campo]: _removido, ...resto } = atual;
      return resto;
    });

  const mudarDados = (campo, valor, mascara) => {
    setDados((atual) => ({ ...atual, [campo]: mascara ? mascara(valor) : valor }));
    limparErro(campo);
  };
  const mudarEntrega = (campo, valor, mascara) => {
    setEntrega((atual) => ({ ...atual, [campo]: mascara ? mascara(valor) : valor }));
    limparErro(campo);
  };
  const mudarPagamento = (campo, valor, mascara) => {
    setPagamento((atual) => ({ ...atual, [campo]: mascara ? mascara(valor) : valor }));
    limparErro(campo === "numero" ? "numeroCartao" : campo);
  };

  const trocarTipoPagamento = (tipo) => {
    const validas = opcoesParcelas(totalCartao).map((o) => o.quantidade);
    setPagamento((atual) => ({
      ...atual,
      tipo,
      parcelas: validas.includes(atual.parcelas) ? atual.parcelas : validas.at(-1),
    }));
    setErros({});
  };

  const textoPagamento = (pag = pagamento, totalPag = total) => {
    if (pag.tipo === "pix") return `Pix à vista — ${formatarPreco(totalPag)} (com 5% OFF)`;
    if (pag.tipo === "boleto") {
      return `Boleto — ${formatarPreco(totalPag)} (vencimento em ${formatarData(somarDiasUteis(2))})`;
    }
    const bandeira = bandeiraCartao(pag.numero) || pag.bandeira || "Cartão";
    const final = soDigitos(pag.numero).slice(-4) || pag.finalCartao;
    return `${bandeira} •••• ${final} — ${pag.parcelas}x de ${formatarPreco(totalPag / pag.parcelas)} sem juros`;
  };

  const enderecoTexto = (ent = entrega) =>
    ent.freteId === "retirada"
      ? "Retirada na loja NORDZ — balcão da Coleção Ártica"
      : `${ent.endereco}, ${ent.numero}${ent.complemento ? ` — ${ent.complemento}` : ""}, ${ent.bairro}, ${ent.cidade}/${ent.uf} — CEP ${ent.cep}`;

  const confirmarPedido = async () => {
    if (enviandoRef.current || sacola.length === 0) return;
    // Revalida tudo antes de fechar (a pessoa pode ter editado algo)
    for (const i of [0, 1, 2]) {
      const errosEtapa = validarEtapaCheckout(i, { dados, entrega, pagamento });
      if (Object.keys(errosEtapa).length > 0) {
        setErros(errosEtapa);
        setEtapa(i);
        mostrarToast("⚠️ Confira os campos destacados.");
        return;
      }
    }
    enviandoRef.current = true;
    setEnviando(true);
    const numero = `NORDZ-${Math.floor(100000 + Math.random() * 900000)}`;
    const pedidoLocal = {
      numero,
      status: "recebido",
      salvoNoServidor: false,
      itens: sacola.map((item) => ({ ...item, produto: produtoPorId(item.id) })),
      cupomAplicado,
      dados: { ...dados },
      entrega: { ...entrega },
      pagamento: {
        tipo: pagamento.tipo,
        parcelas: pagamento.tipo === "cartao" ? pagamento.parcelas : 1,
        bandeira: pagamento.tipo === "cartao" ? bandeiraCartao(pagamento.numero) : null,
        finalCartao: pagamento.tipo === "cartao" ? soDigitos(pagamento.numero).slice(-4) : null,
      },
      subtotal, desconto, descontoPix, frete, total,
      codigoPix: pagamento.tipo === "pix" ? codigoPixSimulado(numero, total) : null,
      codigoBoleto: pagamento.tipo === "boleto" ? codigoBoletoSimulado(numero) : null,
      vencimentoBoleto: pagamento.tipo === "boleto" ? formatarData(somarDiasUteis(2)) : null,
      prazoEntrega: `${opcaoFrete.nome} · ${opcaoFrete.prazo} (até ${formatarData(somarDiasUteis(opcaoFrete.diasMax))})`,
    };
    // Tenta o backend local; desligado = confirmação local mesmo.
    // Logado, o pedido vai com o token da conta (entra em
    // "Meus pedidos"); se a sessão tiver expirado (401), limpa a
    // sessão e reenvia sem conta pra compra não travar.
    const corpoPedido = {
      itens: sacola.map(({ id, tamanho, quantidade }) => ({ id, tamanho, quantidade })),
      cupom: cupomAplicado,
      dados,
      entrega,
      pagamento: pedidoLocal.pagamento,
    };
    let salvo = contaSessao?.token
      ? await enviarPedidoAutorizado(corpoPedido, contaSessao.token)
      : await enviarPedidoBackend(corpoPedido);
    if (salvo?.status === 401 && contaSessao?.token) {
      aoSessaoExpirada?.();
      salvo = await enviarPedidoBackend(corpoPedido);
      if (!salvo?.erroServidor) {
        mostrarToast("⚠️ Sua sessão expirou — pedido confirmado sem conta. Entre de novo pra acompanhar.");
      }
    }
    if (salvo?.erroServidor) {
      // Backend ligado mas recusou (ex.: esgotado): mostra e não confirma
      enviandoRef.current = false;
      setEnviando(false);
      mostrarToast(`⚠️ ${salvo.erroServidor}`);
      return;
    }
    if (salvo?.numero) {
      // O servidor recalcula tudo: usamos os valores dele
      Object.assign(pedidoLocal, salvo, { salvoNoServidor: true });
      pedidoLocal.itens = pedidoLocal.itens.map((item) => ({
        ...item,
        produto: produtoPorId(item.id) ?? item.produto,
      }));
    }
    setPedido(pedidoLocal);
    enviandoRef.current = false;
    setEnviando(false);
    // Não guarda número/CVV do cartão pra próxima compra
    setPagamento((atual) => ({ ...atual, numero: "", nomeCartao: "", validade: "", cvv: "" }));
    limparSacola();
  };

  const avancar = (evento) => {
    evento.preventDefault();
    if (etapa < 3) {
      const errosEtapa = validarEtapaCheckout(etapa, { dados, entrega, pagamento });
      if (Object.keys(errosEtapa).length > 0) {
        setErros(errosEtapa);
        mostrarToast("⚠️ Confira os campos destacados.");
        requestAnimationFrame(() =>
          painelRef.current?.querySelector('[aria-invalid="true"]')?.focus()
        );
        return;
      }
      setEtapasValidadas((atual) => new Set(atual).add(etapa));
      setErros({});
      setEtapa(etapa + 1);
      return;
    }
    confirmarPedido();
  };

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(codigo);
      mostrarToast("📋 Código copiado!");
    } catch {
      mostrarToast("Selecione o código e copie manualmente.");
    }
  };

  const resumo = (
    <aside className="checkout-resumo" aria-label="Resumo do pedido">
      <h3>Resumo do pedido</h3>
      <div className="checkout-resumo-itens">
        {sacola.map((item) => {
          const p = produtoPorId(item.id);
          if (!p) return null;
          return (
            <div className="checkout-resumo-item" key={`${item.id}-${item.tamanho}`}>
              <img src={urlFoto(p.imagem)} alt="" loading="lazy" decoding="async" />
              <div className="info">
                <strong>{p.nome}</strong>
                <span>Tam. {item.tamanho} · {item.quantidade}x {formatarPreco(p.preco)}</span>
              </div>
              <strong>{formatarPreco(p.preco * item.quantidade)}</strong>
            </div>
          );
        })}
      </div>
      <div className="resumo">
        <div className="resumo-linha"><span>Subtotal</span><strong>{formatarPreco(subtotal)}</strong></div>
        {desconto > 0 && (
          <div className="resumo-linha desconto">
            <span>Desconto ({cupomAplicado})</span><strong>− {formatarPreco(desconto)}</strong>
          </div>
        )}
        {descontoPix > 0 && (
          <div className="resumo-linha desconto">
            <span>Desconto Pix (5%)</span><strong>− {formatarPreco(descontoPix)}</strong>
          </div>
        )}
        <div className={`resumo-linha ${frete === 0 ? "frete-gratis" : ""}`}>
          <span>Frete ({opcaoFrete.nome.toLowerCase()})</span>
          <strong>{frete === 0 ? "GRÁTIS" : formatarPreco(frete)}</strong>
        </div>
        <div className="resumo-linha resumo-total">
          <span>Total</span><strong>{formatarPreco(total)}</strong>
        </div>
        <p className="resumo-parcelas">
          {pagamento.tipo === "cartao"
            ? `${pagamento.parcelas}x de ${formatarPreco(total / pagamento.parcelas)} sem juros no cartão`
            : pagamento.tipo === "pix"
              ? "à vista no Pix, com 5% OFF"
              : "à vista no boleto"}
        </p>
      </div>
      <p className="checkout-selo-seguro">🔒 Compra simulada: nenhum dado sai do seu navegador.</p>
    </aside>
  );

  const etapaDados = (
    <>
      <h3>Seus dados</h3>
      {contaSessao?.usuario && (
        <p className="checkout-aviso conta-checkout-aviso" role="status">
          👤 Comprando como <strong>{contaSessao.usuario.nome}</strong> ({contaSessao.usuario.email})
          — este pedido fica salvo em <strong>Meus pedidos</strong>.
        </p>
      )}
      <div className="checkout-campos">
        <Campo id="nome" rotulo="Nome completo" largo erro={erros.nome}
               autoComplete="name" placeholder="Como está no documento"
               value={dados.nome} onChange={(e) => mudarDados("nome", e.target.value)} />
        <Campo id="email" rotulo="E-mail" type="email" erro={erros.email}
               autoComplete="email" placeholder="voce@email.com"
               value={dados.email} onChange={(e) => mudarDados("email", e.target.value)} />
        <Campo id="telefone" rotulo="Telefone / WhatsApp" type="tel" erro={erros.telefone}
               autoComplete="tel" placeholder="(11) 99999-9999"
               value={dados.telefone}
               onChange={(e) => mudarDados("telefone", e.target.value, mascaraTelefone)} />
        <Campo id="cpf" rotulo="CPF" opcional erro={erros.cpf}
               placeholder="000.000.000-00" dica="Só pra nota fiscal, se quiser."
               value={dados.cpf}
               onChange={(e) => mudarDados("cpf", e.target.value, mascaraCpf)} />
      </div>
    </>
  );

  const etapaEntrega = (
    <>
      <h3>Entrega</h3>
      <div className="checkout-campos">
        <Campo id="cep" rotulo="CEP" erro={erros.cep} autoComplete="postal-code"
               placeholder="00000-000" value={entrega.cep}
               onChange={(e) => mudarEntrega("cep", e.target.value, mascaraCep)} />
        <Campo id="endereco" rotulo="Endereço" erro={erros.endereco}
               autoComplete="street-address" placeholder="Rua, avenida..."
               value={entrega.endereco}
               onChange={(e) => mudarEntrega("endereco", e.target.value)} />
        <Campo id="numero" rotulo="Número" erro={erros.numero} placeholder="123"
               value={entrega.numero}
               onChange={(e) => mudarEntrega("numero", e.target.value)} />
        <Campo id="complemento" rotulo="Complemento" opcional
               placeholder="Apto, bloco, referência" value={entrega.complemento}
               onChange={(e) => mudarEntrega("complemento", e.target.value)} />
        <Campo id="bairro" rotulo="Bairro" erro={erros.bairro} value={entrega.bairro}
               onChange={(e) => mudarEntrega("bairro", e.target.value)} />
        <Campo id="cidade" rotulo="Cidade" erro={erros.cidade}
               autoComplete="address-level2" value={entrega.cidade}
               onChange={(e) => mudarEntrega("cidade", e.target.value)} />
        <div className={`campo ${erros.uf ? "com-erro" : ""}`}>
          <label htmlFor="checkout-uf">UF</label>
          <select id="checkout-uf" name="uf" value={entrega.uf}
                  aria-invalid={Boolean(erros.uf)} aria-describedby="erro-uf"
                  onChange={(e) => mudarEntrega("uf", e.target.value)}>
            <option value="">Selecione</option>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </select>
          <p className="erro-campo" id="erro-uf" role="alert">{erros.uf ?? ""}</p>
        </div>
      </div>
      <h3 style={{ marginTop: "1.4rem" }}>Forma de entrega</h3>
      <div className="opcoes-escolha" role="radiogroup" aria-label="Forma de entrega">
        {OPCOES_FRETE.map((opcao) => {
          const valor = opcao.id === "padrao" && freteGratisPadrao ? 0 : opcao.valor;
          const selecionada = entrega.freteId === opcao.id;
          return (
            <button key={opcao.id} type="button" role="radio" aria-checked={selecionada}
                    className={`opcao-escolha ${selecionada ? "selecionada" : ""}`}
                    onClick={() => mudarEntrega("freteId", opcao.id)}>
              <span className="radio-visual" aria-hidden="true" />
              <span className="opcao-texto">
                <strong>
                  {opcao.nome}
                  {opcao.id === "padrao" && freteGratisPadrao &&
                    <span className="selo-pagamento">você ganhou</span>}
                </strong>
                <span>
                  {opcao.prazo}
                  {opcao.id === "retirada" && " — Loja NORDZ, balcão da Coleção Ártica"}
                </span>
              </span>
              <span className={`opcao-preco ${valor === 0 ? "gratis" : ""}`}>
                {valor === 0 ? "GRÁTIS" : formatarPreco(valor)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );

  const bandeira = bandeiraCartao(pagamento.numero);
  const etapaPagamento = (
    <>
      <h3>Pagamento</h3>
      <div className="opcoes-escolha" role="radiogroup" aria-label="Forma de pagamento">
        <button type="button" role="radio" aria-checked={pagamento.tipo === "pix"}
                className={`opcao-escolha ${pagamento.tipo === "pix" ? "selecionada" : ""}`}
                onClick={() => trocarTipoPagamento("pix")}>
          <span className="radio-visual" aria-hidden="true" />
          <span className="opcao-texto">
            <strong>Pix <span className="selo-pagamento">5% OFF</span></strong>
            <span>
              Aprovação na hora. Você economiza{" "}
              {formatarPreco((subtotal - desconto) * DESCONTO_PIX)}.
            </span>
          </span>
          <span className="opcao-preco">
            {formatarPreco(pagamento.tipo === "pix" ? total : total + descontoPix)}
          </span>
        </button>
        <button type="button" role="radio" aria-checked={pagamento.tipo === "cartao"}
                className={`opcao-escolha ${pagamento.tipo === "cartao" ? "selecionada" : ""}`}
                onClick={() => trocarTipoPagamento("cartao")}>
          <span className="radio-visual" aria-hidden="true" />
          <span className="opcao-texto">
            <strong>Cartão de crédito</strong>
            <span>Em até {parcelasOpcoes.at(-1).quantidade}x sem juros.</span>
          </span>
          <span className="opcao-preco">
            {parcelasOpcoes.at(-1).quantidade}x de {formatarPreco(parcelasOpcoes.at(-1).valor)}
          </span>
        </button>
        <button type="button" role="radio" aria-checked={pagamento.tipo === "boleto"}
                className={`opcao-escolha ${pagamento.tipo === "boleto" ? "selecionada" : ""}`}
                onClick={() => trocarTipoPagamento("boleto")}>
          <span className="radio-visual" aria-hidden="true" />
          <span className="opcao-texto">
            <strong>Boleto bancário</strong>
            <span>Vencimento em 2 dias úteis. O pedido é separado após a confirmação.</span>
          </span>
          <span className="opcao-preco">
            {formatarPreco(pagamento.tipo === "boleto" ? total : total + descontoPix)}
          </span>
        </button>
      </div>

      {pagamento.tipo === "pix" && (
        <div className="pagamento-detalhe">
          <p>⚡ Ao confirmar, geramos um <strong>código Pix copia e cola</strong> (simulado) pra você testar o fluxo.</p>
          <p>Total no Pix: <strong>{formatarPreco(total)}</strong> (já com os 5% OFF).</p>
        </div>
      )}
      {pagamento.tipo === "boleto" && (
        <div className="pagamento-detalhe">
          <p>
            🧾 Ao confirmar, geramos a <strong>linha digitável do boleto</strong> (simulada),
            com vencimento em <strong>{formatarData(somarDiasUteis(2))}</strong>.
          </p>
          <p>Total no boleto: <strong>{formatarPreco(total)}</strong>.</p>
        </div>
      )}
      {pagamento.tipo === "cartao" && (
        <div className="pagamento-detalhe">
          <div className="checkout-campos">
            <Campo id="numeroCartao" largo erro={erros.numeroCartao}
                   rotulo={`Número do cartão${bandeira ? ` · ${bandeira}` : ""}`}
                   autoComplete="cc-number" placeholder="0000 0000 0000 0000"
                   dica="Simulação: pode usar 4111 1111 1111 1111 pra testar."
                   value={pagamento.numero}
                   onChange={(e) => mudarPagamento("numero", e.target.value, mascaraCartao)} />
            <Campo id="nomeCartao" rotulo="Nome impresso no cartão" largo
                   erro={erros.nomeCartao} autoComplete="cc-name"
                   value={pagamento.nomeCartao}
                   onChange={(e) => mudarPagamento("nomeCartao", e.target.value)} />
            <Campo id="validade" rotulo="Validade (MM/AA)" erro={erros.validade}
                   autoComplete="cc-exp" placeholder="12/28" value={pagamento.validade}
                   onChange={(e) => mudarPagamento("validade", e.target.value, mascaraValidade)} />
            <Campo id="cvv" rotulo="CVV" erro={erros.cvv} autoComplete="cc-csc"
                   placeholder="123" value={pagamento.cvv}
                   onChange={(e) => mudarPagamento("cvv", e.target.value, mascaraCvv)} />
            <div className="campo largo">
              <label htmlFor="checkout-parcelas">Parcelamento</label>
              <select id="checkout-parcelas" name="parcelas" value={pagamento.parcelas}
                      onChange={(e) => mudarPagamento("parcelas", Number(e.target.value))}>
                {parcelasOpcoes.map(({ quantidade, valor }) => (
                  <option key={quantidade} value={quantidade}>
                    {quantidade}x de {formatarPreco(valor)} sem juros
                    {quantidade === 1 ? " (à vista)" : ""}
                  </option>
                ))}
              </select>
              <p className="dica-campo">
                Parcela mínima de {formatarPreco(PARCELA_MINIMA)}. Sem juros em todas as opções.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const etapaRevisao = (
    <>
      <h3>Confira antes de confirmar</h3>
      <div className="revisao-bloco">
        <div className="revisao-bloco-topo">
          <h4>👤 Dados</h4>
          <button type="button" className="botao-editar-etapa" onClick={() => setEtapa(0)}>Editar</button>
        </div>
        <p>
          {dados.nome}<br />{dados.email} · {dados.telefone}
          {dados.cpf && <><br />CPF {dados.cpf}</>}
        </p>
      </div>
      <div className="revisao-bloco">
        <div className="revisao-bloco-topo">
          <h4>🚚 Entrega</h4>
          <button type="button" className="botao-editar-etapa" onClick={() => setEtapa(1)}>Editar</button>
        </div>
        <p>
          {enderecoTexto()}<br />
          {opcaoFrete.nome} · {opcaoFrete.prazo} (até {formatarData(somarDiasUteis(opcaoFrete.diasMax))})
        </p>
      </div>
      <div className="revisao-bloco">
        <div className="revisao-bloco-topo">
          <h4>💳 Pagamento</h4>
          <button type="button" className="botao-editar-etapa" onClick={() => setEtapa(2)}>Editar</button>
        </div>
        <p>{textoPagamento()}</p>
      </div>
      <p className="checkout-aviso">
        🧪 Isto é uma <strong>simulação</strong>: nenhum pagamento real será feito e nenhum
        dado sai do seu navegador — se o backend local estiver ligado, o pedido fica salvo
        nele e aparece no site ADM.
      </p>
    </>
  );

  const conteudos = [etapaDados, etapaEntrega, etapaPagamento, etapaRevisao];

  return (
    <div className="modal aberto" role="dialog" aria-modal="true" aria-labelledby="checkout-titulo">
      <div className="modal-caixa checkout-caixa" ref={painelRef}>
        <button type="button" className="modal-fechar" aria-label="Fechar checkout"
                disabled={enviando} onClick={aoFechar}>
          ✕
        </button>

        {pedido ? (
          <div className="checkout checkout-confirmacao">
            <div className="icone">🎉</div>
            <h2 id="checkout-titulo">Pedido confirmado!</h2>
            <p>
              Número do pedido: <span className="numero">{pedido.numero}</span>
              <br />
              {pedido.salvoNoServidor
                ? "💾 Pedido salvo no servidor local — já aparece no site ADM."
                : "🧪 Modo demonstração: backend desligado, pedido gerado só neste navegador."}
            </p>

            {pedido.codigoPix && (
              <div className="codigo-pagamento">
                <h4>⚡ Pague com Pix (simulado)</h4>
                <QrSimulado codigo={pedido.codigoPix} />
                <code>{pedido.codigoPix}</code>
                <button type="button" className="botao-copiar-codigo"
                        onClick={() => copiarCodigo(pedido.codigoPix)}>
                  Copiar código Pix
                </button>
              </div>
            )}
            {pedido.codigoBoleto && (
              <div className="codigo-pagamento">
                <h4>🧾 Boleto (simulado) — vencimento em {pedido.vencimentoBoleto}</h4>
                <code>{pedido.codigoBoleto}</code>
                <button type="button" className="botao-copiar-codigo"
                        onClick={() => copiarCodigo(pedido.codigoBoleto)}>
                  Copiar linha digitável
                </button>
              </div>
            )}

            <div className="confirmacao-grade">
              <div className="revisao-bloco">
                <h4>📦 Itens</h4>
                {pedido.itens.map((item) => (
                  <div className="resumo-linha" key={`${item.id}-${item.tamanho}`}>
                    <span>{item.quantidade}x {item.nome ?? item.produto?.nome} (tam. {item.tamanho})</span>
                    <strong>{formatarPreco((item.precoUnitario ?? item.produto?.preco ?? 0) * item.quantidade)}</strong>
                  </div>
                ))}
                <div className="resumo-linha">
                  <span>Subtotal</span><strong>{formatarPreco(pedido.subtotal)}</strong>
                </div>
                {pedido.desconto > 0 && (
                  <div className="resumo-linha desconto">
                    <span>Desconto ({pedido.cupomAplicado})</span>
                    <strong>− {formatarPreco(pedido.desconto)}</strong>
                  </div>
                )}
                {pedido.descontoPix > 0 && (
                  <div className="resumo-linha desconto">
                    <span>Desconto Pix (5%)</span>
                    <strong>− {formatarPreco(pedido.descontoPix)}</strong>
                  </div>
                )}
                <div className="resumo-linha">
                  <span>Frete</span>
                  <strong>{pedido.frete === 0 ? "GRÁTIS" : formatarPreco(pedido.frete)}</strong>
                </div>
                <div className="resumo-linha resumo-total">
                  <span>Total</span><strong>{formatarPreco(pedido.total)}</strong>
                </div>
              </div>
              <div>
                <div className="revisao-bloco">
                  <h4>💳 Pagamento</h4>
                  <p>{textoPagamento(pedido.pagamento, pedido.total)}</p>
                </div>
                <div className="revisao-bloco">
                  <h4>🚚 Entrega</h4>
                  <p>
                    {pedido.dados.nome}<br />{enderecoTexto(pedido.entrega)}<br />
                    <strong>Prazo estimado:</strong> {pedido.prazoEntrega}
                  </p>
                </div>
              </div>
            </div>
            <p>
              Isso é uma simulação — nenhum pagamento foi feito.
              <br />Obrigado por comprar na NORDZ!
            </p>
            <div className="checkout-acoes confirmacao-acoes">
              {/* Rastreio já preenchido: consulta sozinho só se o pedido
                  foi salvo no servidor; no modo demonstração, o modal
                  avisa que ainda não dá pra rastrear (sem fingir). */}
              <button
                type="button"
                className="botao-adicionar"
                onClick={() =>
                  aoAcompanharEntrega?.({
                    numero: pedido.numero,
                    contato: dados.email,
                    consultar: Boolean(pedido.salvoNoServidor),
                    demonstracao: !pedido.salvoNoServidor,
                  })
                }
              >
                {contaSessao?.token && pedido.salvoNoServidor
                  ? "📦 Ver meus pedidos"
                  : "🚚 Acompanhar entrega"}
              </button>
              <button type="button" className="botao-secundario" onClick={aoFechar}>
                Continuar comprando
              </button>
            </div>
          </div>
        ) : (
          <div className="checkout">
            <div className="checkout-topo">
              <p className="microtexto">[ CHECKOUT ] [ COLEÇÃO ÁRTICA 01 ]</p>
              <h2 id="checkout-titulo">Finalizar compra</h2>
            </div>
            <ol className="checkout-etapas">
              {ETAPAS_CHECKOUT.map((nome, i) => {
                const validada = etapasValidadas.has(i);
                const clicavel = !enviando && (validada || i < etapa);
                return (
                  <li key={nome}>
                    <button type="button" disabled={!clicavel}
                            aria-current={i === etapa ? "step" : "false"}
                            className={`checkout-etapa-botao ${i === etapa ? "atual" : ""} ${validada && i !== etapa ? "validada" : ""}`}
                            onClick={() => { setEtapa(i); setErros({}); }}>
                      <span className="numero-etapa">
                        {validada && i !== etapa ? "✓" : i + 1}
                      </span>{" "}
                      {nome}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="checkout-grade">
              <form className="checkout-painel" noValidate onSubmit={avancar}>
                {conteudos[etapa]}
                <div className="checkout-acoes">
                  {etapa > 0 ? (
                    <button type="button" className="botao-secundario"
                            onClick={() => { setEtapa(etapa - 1); setErros({}); }}>
                      ← Voltar
                    </button>
                  ) : (
                    <button type="button" className="botao-secundario" disabled={enviando} onClick={aoFechar}>
                      ← Voltar pra BAG
                    </button>
                  )}
                  <button type="submit" className="botao-adicionar" disabled={enviando}>
                    {etapa === 3
                      ? enviando ? "Confirmando..." : "Confirmar pedido (simulação) 🎉"
                      : "Continuar →"}
                  </button>
                </div>
              </form>
              {resumo}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
