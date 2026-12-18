// Ponto de entrada do React: monta o <App /> dentro da div #root.
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { CarrinhoProvider } from "./context/CarrinhoContext.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* O Provider deixa a sacola disponível pra loja inteira (Context API). */}
    <CarrinhoProvider>
      <App />
    </CarrinhoProvider>
  </React.StrictMode>
);
