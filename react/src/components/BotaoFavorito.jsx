// Coração de favorito: no card é só o ícone sobre a foto;
// no modal ganha texto ("Favoritar" / "Favoritado").
export default function BotaoFavorito({ produto, favorito, aoAlternar, comTexto = false }) {
  return (
    <button
      type="button"
      className={`botao-favorito ${comTexto ? "com-texto" : "sobre-foto"} ${favorito ? "ativo" : ""}`}
      aria-pressed={favorito}
      aria-label={
        favorito
          ? `Remover ${produto.nome} dos favoritos`
          : `Adicionar ${produto.nome} aos favoritos`
      }
      title={favorito ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      onClick={(evento) => {
        evento.stopPropagation(); // coração não abre o produto
        aoAlternar?.(produto);
      }}
    >
      <span className="botao-favorito-coracao" aria-hidden="true">
        {favorito ? "❤️" : "🤍"}
      </span>
      {comTexto && <span>{favorito ? "Favoritado" : "Favoritar"}</span>}
    </button>
  );
}
