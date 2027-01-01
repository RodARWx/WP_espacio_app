import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@espacio/ui/tokens.css";
import "@espacio/ui/espacio-tokens.css";
import App from "./App";
import { initEspacioSentry } from "./observability/sentry";
import { AppStateProvider } from "./state/AppStateProvider";

initEspacioSentry();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppStateProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AppStateProvider>
  </StrictMode>
);
