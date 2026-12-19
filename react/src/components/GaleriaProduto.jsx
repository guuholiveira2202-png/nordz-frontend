// Galeria de fotos do produto (modal de detalhe).
// Produto com 1 foto só: visual de sempre, sem nenhum controle.
// Com 2+: foto grande, setas ‹ ›, bolinhas, miniaturas, swipe no
// celular (touch) e teclado ←/→. A primeira foto é a capa; as
// demais carregam com loading="lazy" pra vitrine continuar leve.
import { useEffect, useRef, useState } from "react";
import { imagensDoProduto, urlFoto } from "../data/produtos.js";

export default function GaleriaProduto({ produto }) {
  const fotos = imagensDoProduto(produto).map(urlFoto);
  const total = fotos.length;
  const [indice, setIndice] = useState(0);
  const toqueInicial = useRef(null);

  // Trocou o produto (ex.: clicou num parecido): volta pra capa,
  // já na renderização, sem piscar a foto antiga do produto novo.
  const chaveProduto = `${produto?.id ?? ""}|${fotos.join("|")}`;
  const [chaveAnterior, setChaveAnterior] = useState(chaveProduto);
  if (chaveAnterior !== chaveProduto) {
    setChaveAnterior(chaveProduto);
    setIndice(0);
  }

  const irPara = (novo) => {
    if (total < 2) return;
    setIndice(((novo % total) + total) % total); // gira nas pontas
  };

  // Teclado ←/→ enquanto a galeria está aberta (modal montado).
  useEffect(() => {
    if (total < 2) return undefined;
    const aoTeclar = (evento) => {
      if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
      const alvo = evento.target;
      // Não rouba a seta de quem está digitando num campo
      if (alvo?.closest?.("input, textarea, select, [contenteditable]")) return;
      evento.preventDefault();
      setIndice((atual) =>
        (atual + (evento.key === "ArrowRight" ? 1 : -1) + total) % total
      );
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [total]);

  // 1 foto (ou nenhuma): exatamente o bloco de antes, sem controles.
  if (total < 2) {
    return (
      <div className="modal-foto">
        <img src={fotos[0] ?? ""} alt={produto.nome} loading="lazy" decoding="async" />
      </div>
    );
  }

  const atual = Math.min(indice, total - 1);

  // Swipe: só conta arrasto horizontal de verdade (>= 40px e mais
  // horizontal que vertical), pra não atrapalhar a rolagem da página.
  const aoTocar = (evento) => {
    const toque = evento.touches[0];
    toqueInicial.current = toque ? { x: toque.clientX, y: toque.clientY } : null;
  };
  const aoSoltar = (evento) => {
    const inicio = toqueInicial.current;
    toqueInicial.current = null;
    const toque = evento.changedTouches[0];
    if (!inicio || !toque) return;
    const dx = toque.clientX - inicio.x;
    const dy = toque.clientY - inicio.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
    irPara(atual + (dx < 0 ? 1 : -1)); // arrastou pra esquerda: próxima
  };

  return (
    <div
      className="modal-foto galeria"
      role="group"
      aria-roledescription="galeria de fotos"
      aria-label={`Fotos de ${produto.nome}`}
    >
      <div className="galeria-palco" onTouchStart={aoTocar} onTouchEnd={aoSoltar}>
        <img
          key={fotos[atual]}
          className="galeria-foto-atual"
          src={fotos[atual]}
          alt={`${produto.nome} — foto ${atual + 1} de ${total}`}
          loading={atual === 0 ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
        />
        <button
          type="button"
          className="galeria-seta galeria-seta-anterior"
          aria-label="Foto anterior"
          onClick={() => irPara(atual - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="galeria-seta galeria-seta-proxima"
          aria-label="Próxima foto"
          onClick={() => irPara(atual + 1)}
        >
          ›
        </button>
        <span className="galeria-contador" aria-live="polite">
          {`📸 ${atual + 1}/${total}`}
        </span>
        <div className="galeria-bolinhas">
          {fotos.map((foto, i) => (
            <button
              key={foto}
              type="button"
              className={`galeria-bolinha ${i === atual ? "ativa" : ""}`}
              aria-label={`Ir para a foto ${i + 1} de ${total}`}
              aria-current={i === atual || undefined}
              onClick={() => irPara(i)}
            />
          ))}
        </div>
      </div>
      <div className="galeria-miniaturas">
        {fotos.map((foto, i) => (
          <button
            key={foto}
            type="button"
            className={`galeria-miniatura ${i === atual ? "ativa" : ""}`}
            aria-label={`Ver foto ${i + 1} de ${total} de ${produto.nome}`}
            aria-pressed={i === atual}
            onClick={() => irPara(i)}
          >
            <img
              src={foto}
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
