// Favoritos da NORDZ: coração nos cards/modal, salvos no aparelho
// (localStorage "nordz-favoritos", lista de ids) e sincronizados com
// a conta quando o cliente está logado.
// Contrato da API (backend):
//   GET /api/conta/favoritos            (Bearer) -> { produtoIds: [...] }
//   PUT /api/conta/favoritos { produtoIds } (Bearer) -> { produtoIds: [...] }
// Sem login (ou com o servidor fora do ar) vale a lista do aparelho;
// no login as duas listas se juntam (merge) e o resultado sobe pra API.
import { URL_BACKEND } from "../data/produtos.js";

export const CHAVE_FAVORITOS = "nordz-favoritos";

// Id válido: número finito ou texto não vazio (a API usa número,
// mas lista antiga/adulterada não pode quebrar a loja).
const idValido = (id) =>
  (typeof id === "number" && Number.isFinite(id)) ||
  (typeof id === "string" && id.trim() !== "");

// Lista saneada: só ids válidos, sem repetir, ordem preservada.
// Aceita também itens-objeto ({ id } / { produtoId }) por segurança.
export const normalizarIdsFavoritos = (lista) => {
  const ids = [];
  for (const item of Array.isArray(lista) ? lista : []) {
    const id = item && typeof item === "object" ? item.id ?? item.produtoId : item;
    if (idValido(id) && !ids.some((atual) => String(atual) === String(id))) {
      ids.push(id);
    }
  }
  return ids;
};

// União de duas listas (merge do login): aparelho primeiro, depois
// o que só existia na conta.
export const unirFavoritos = (a, b) =>
  normalizarIdsFavoritos([...normalizarIdsFavoritos(a), ...normalizarIdsFavoritos(b)]);

export const lerFavoritosLocais = () => {
  try {
    return normalizarIdsFavoritos(JSON.parse(localStorage.getItem(CHAVE_FAVORITOS) ?? "[]"));
  } catch {
    return []; // localStorage bloqueado ou JSON quebrado: sem favoritos
  }
};

export const salvarFavoritosLocais = (ids) => {
  try {
    localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(normalizarIdsFavoritos(ids)));
  } catch { /* sem localStorage os favoritos valem só nesta aba */ }
};

// Extrai a lista do corpo da API ({ produtoIds } é o contrato;
// { favoritos } entra como reserva pra não perder a sincronização).
const idsDoCorpo = (corpo) => {
  if (Array.isArray(corpo?.produtoIds)) return normalizarIdsFavoritos(corpo.produtoIds);
  if (Array.isArray(corpo?.favoritos)) return normalizarIdsFavoritos(corpo.favoritos);
  if (Array.isArray(corpo)) return normalizarIdsFavoritos(corpo);
  return null;
};

// Busca os favoritos da conta. Devolve { ids } no sucesso,
// { sessaoExpirada: true } no 401 e null em qualquer outra falha
// (rede/servidor acordando: mantém a lista do aparelho, sem apagar nada).
export const buscarFavoritosApi = async (token) => {
  if (!token) return null;
  try {
    const resposta = await fetch(`${URL_BACKEND}/api/conta/favoritos`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60_000),
    });
    if (resposta.status === 401) return { sessaoExpirada: true };
    if (!resposta.ok) return null;
    const ids = idsDoCorpo(await resposta.json().catch(() => ({})));
    return ids ? { ids } : null;
  } catch {
    return null;
  }
};

// Sobe a lista pra conta. Mesmo retorno do buscar: { ids } (a lista
// que o servidor confirmou, já saneada por ele), { sessaoExpirada }
// no 401 ou null se não deu pra sincronizar agora.
export const enviarFavoritosApi = async (token, ids) => {
  if (!token) return null;
  try {
    const resposta = await fetch(`${URL_BACKEND}/api/conta/favoritos`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ produtoIds: normalizarIdsFavoritos(ids) }),
      signal: AbortSignal.timeout(60_000),
    });
    if (resposta.status === 401) return { sessaoExpirada: true };
    if (!resposta.ok) return null;
    const confirmados = idsDoCorpo(await resposta.json().catch(() => ({})));
    return { ids: confirmados ?? normalizarIdsFavoritos(ids) };
  } catch {
    return null;
  }
};
