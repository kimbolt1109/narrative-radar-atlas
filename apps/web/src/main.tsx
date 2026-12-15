import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { loadWebConfig } from "@/config";
import { App } from "@/App";

import "./styles.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("index.html must contain a #root element");
}

const config = loadWebConfig();

createRoot(container).render(
  <StrictMode>
    <App apiBaseUrl={config.apiBaseUrl} />
  </StrictMode>,
);
