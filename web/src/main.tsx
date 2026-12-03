import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/geist-mono/400.css";
import "./styles/index.css";
import { inject } from "@vercel/analytics";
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

// Vercel Web Analytics (D-56): page views only, no cookies, no personal data. It runs on the deployed
// site only, not on localhost or under automation, so local runs and tests send nothing. Page changes
// use pushState, which the script picks up as page views.
if (import.meta.env.PROD && !navigator.webdriver && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  inject({ mode: "production", framework: "vite" });
}
