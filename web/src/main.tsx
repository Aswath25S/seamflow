import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/instrument-serif/latin-400.css"; // titles (feedback F-011)
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./styles/index.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Builder feedback mode: dev server only, never in the production build (DECISIONS D-41).
if (import.meta.env.DEV) {
  void import("./dev/Feedback").then(({ mountFeedback }) => mountFeedback());
}
