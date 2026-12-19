// ============================================================
// Checkout da NORDZ — regras e validações (funções puras).
// SIMULAÇÃO: nenhum pagamento real acontece. Ao confirmar, a
// loja tenta enviar o pedido pro backend local; se ele estiver
// desligado, a confirmação é gerada no próprio navegador.
// ============================================================
import { FRETE_GRATIS_A_PARTIR_DE, FRETE_PADRAO, URL_BACKEND } from "../data/produtos.js";

// (URL_BACKEND fica na configuração em data/produtos.js)
export const DESCONTO_PIX = 0.05; // 5% OFF pagando no Pix
export const PARCELA_MINIMA = 20; // parcela mínima no cartão: R$ 20
export const MAX_PARCELAS = 10; // até 10x sem juros

export const OPCOES_FRETE = [
  { id: "padrao", nome: "Entrega padrão", prazo: "5 a 8 dias úteis", diasMin: 5, diasMax: 8, valor: FRETE_PADRAO },
  { id: "expresso", nome: "Entrega expressa", prazo: "2 a 3 dias úteis", diasMin: 2, diasMax: 3, valor: 34.9 },
  { id: "retirada", nome: "Retirar na loja", prazo: "Pronto em 1 dia útil", diasMin: 1, diasMax: 1, valor: 0 },
];

export const ETAPAS_CHECKOUT = ["Dados", "Entrega", "Pagamento", "Revisão"];
export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export const soDigitos = (texto = "") => String(texto).replace(/\D/g, "");

// ---------- Máscaras (aplicadas enquanto a pessoa digita) ----------
export const mascaraTelefone = (v) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
export const mascaraCpf = (v) => soDigitos(v).slice(0, 11)
  .replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2")
  .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
export const mascaraCep = (v) => soDigitos(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
export const mascaraCartao = (v) => soDigitos(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
export const mascaraValidade = (v) => soDigitos(v).slice(0, 4).replace(/(\d{2})(\d)/, "$1/$2");
export const mascaraCvv = (v) => soDigitos(v).slice(0, 4);

// ---------- Validações amigáveis ----------
export const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v ?? "").trim());

export const cpfValido = (v) => {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (base, peso) => {
    const soma = [...base].reduce((s, n, i) => s + Number(n) * (peso - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(d.slice(0, 9), 10) === Number(d[9]) &&
         digito(d.slice(0, 10), 11) === Number(d[10]);
};

// Luhn: confere se o número do cartão "fecha" matematicamente.
export const cartaoValido = (v) => {
  const d = soDigitos(v);
  if (d.length < 13 || d.length > 19) return false;
  let soma = 0;
  [...d].reverse().forEach((n, i) => {
    let numero = Number(n);
    if (i % 2 === 1) { numero *= 2; if (numero > 9) numero -= 9; }
    soma += numero;
  });
  return soma % 10 === 0;
};

export const bandeiraCartao = (v) => {
  const d = soDigitos(v);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|5090|6277|6362|6363|650|6516|6550)/.test(d)) return "Elo";
  if (/^(606282|3841)/.test(d)) return "Hipercard";
  return d.length >= 4 ? "Cartão" : "";
};

export const validadeValida = (v) => {
  const [mes, ano] = v.split("/").map(Number);
  if (!mes || mes < 1 || mes > 12 || !ano) return false;
  const agora = new Date();
  const anoAtual = agora.getFullYear() % 100;
  return ano > anoAtual || (ano === anoAtual && mes >= agora.getMonth() + 1);
};

// Valida uma etapa e devolve { campo: mensagemDeErro } (vazio = ok).
export const validarEtapaCheckout = (etapa, { dados, entrega, pagamento }) => {
  const erros = {};
  if (etapa === 0) {
    if (dados.nome.trim().split(/\s+/).filter(Boolean).length < 2) erros.nome = "Digite seu nome completo.";
    if (!emailValido(dados.email)) erros.email = "Digite um e-mail válido, tipo voce@email.com.";
    if (soDigitos(dados.telefone).length < 10) erros.telefone = "Digite um telefone com DDD, tipo (11) 99999-9999.";
    if (dados.cpf && !cpfValido(dados.cpf)) erros.cpf = "Esse CPF não parece válido — confira os números.";
  }
  if (etapa === 1 && entrega.freteId !== "retirada") {
    if (soDigitos(entrega.cep).length !== 8) erros.cep = "Digite o CEP com 8 números.";
    if (!entrega.endereco.trim()) erros.endereco = "Digite a rua/avenida.";
    if (!entrega.numero.trim()) erros.numero = "Digite o número (ou S/N).";
    if (!entrega.bairro.trim()) erros.bairro = "Digite o bairro.";
    if (!entrega.cidade.trim()) erros.cidade = "Digite a cidade.";
    if (!entrega.uf) erros.uf = "Selecione o estado (UF).";
  }
  if (etapa === 2 && pagamento.tipo === "cartao") {
    if (!cartaoValido(pagamento.numero)) erros.numeroCartao = "Número do cartão inválido — confira e tente de novo.";
    if (pagamento.nomeCartao.trim().length < 3) erros.nomeCartao = "Digite o nome impresso no cartão.";
    if (!validadeValida(pagamento.validade)) erros.validade = "Validade inválida ou cartão vencido (MM/AA).";
    if (soDigitos(pagamento.cvv).length < 3) erros.cvv = "Digite o CVV (3 números atrás do cartão).";
  }
  return erros;
};

// ---------- Datas (dias úteis) ----------
export const somarDiasUteis = (dias, base = new Date()) => {
  const data = new Date(base);
  let restantes = dias;
  while (restantes > 0) {
    data.setDate(data.getDate() + 1);
    if (data.getDay() !== 0 && data.getDay() !== 6) restantes--;
  }
  return data;
};
export const formatarData = (data) =>
  data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

// ---------- Parcelas e totais ----------
// 1x a 10x sem juros, respeitando a parcela mínima de R$ 20.
export const opcoesParcelas = (total) => {
  const opcoes = [];
  for (let n = 1; n <= MAX_PARCELAS; n++) {
    if (n === 1 || total / n >= PARCELA_MINIMA) {
      opcoes.push({ quantidade: n, valor: total / n });
    }
  }
  return opcoes;
};

// Totais do checkout a partir do subtotal/desconto do cupom da sacola.
export const calcularCheckout = ({ subtotal, desconto, freteId, tipoPagamento }) => {
  desconto = Math.min(Math.max(0, desconto || 0), Math.max(0, subtotal || 0));
  const base = Math.max(0, (subtotal || 0) - desconto);
  const opcaoFrete = OPCOES_FRETE.find((o) => o.id === freteId) ?? OPCOES_FRETE[0];
  const frete = opcaoFrete.id === "padrao" && base >= FRETE_GRATIS_A_PARTIR_DE ? 0 : opcaoFrete.valor;
  const descontoPix = tipoPagamento === "pix" ? base * DESCONTO_PIX : 0;
  const total = base - descontoPix + frete;
  return { subtotal, desconto, descontoPix, frete, total, opcaoFrete };
};

// ---------- Códigos simulados (não pagam nada de verdade) ----------
export const codigoPixSimulado = (numero, total) =>
  `00020126580014BR.GOV.BCB.PIX0136nordz-simulacao-${numero.toLowerCase()}52040000530398654${total.toFixed(2).length}${total.toFixed(2)}5802BR5913NORDZ LOJA6009SAO PAULO62070503***6304SIMU`;

export const codigoBoletoSimulado = (numero) => {
  const base = soDigitos(numero).padStart(6, "0");
  return `34191.79001 01043.510047 91020.150008 1 ${base}0000000000`;
};

// Tenta salvar o pedido no backend local. Se estiver desligado,
// devolve null e a loja usa a confirmação simulada local.
export const enviarPedidoBackend = async (pedido) => {
  const controle = new AbortController();
  // 60s: o Render gratuito dorme e leva ~1 min pra acordar. Com 2,5s
  // o pedido "confirmava" só no navegador e nunca chegava no ADM.
  const timer = setTimeout(() => controle.abort(), 60_000);
  try {
    const resposta = await fetch(`${URL_BACKEND}/api/pedidos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controle.signal,
      body: JSON.stringify(pedido),
    });
    if (!resposta.ok) {
      // Backend ligado mas recusou (ex.: tamanho esgotado, cupom
      // vencido): devolve o motivo pra loja mostrar, sem confirmar local.
      const corpo = await resposta.json().catch(() => ({}));
      return { erroServidor: corpo.erro || "O servidor recusou o pedido." };
    }
    return await resposta.json();
  } catch {
    return null; // backend desligado: modo demonstração local
  } finally {
    clearTimeout(timer);
  }
};
