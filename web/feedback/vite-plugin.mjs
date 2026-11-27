// Vite dev-server endpoint for builder feedback (DECISIONS D-41). `apply: "serve"`: it does not exist
// in `vite build`, so the deployed site stays fully static.
import { add, load } from "./store.mjs";

const MAX_BODY = 20_000;

export function feedbackPlugin() {
  return {
    name: "builder-feedback",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__feedback", (req, res) => {
        const send = (code, body) => {
          res.statusCode = code;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method === "GET") return send(200, load());
        if (req.method !== "POST") return send(405, { error: "GET or POST" });
        let raw = "";
        req.on("data", (c) => {
          raw += c;
          if (raw.length > MAX_BODY) req.destroy();
        });
        req.on("end", () => {
          try {
            const note = add(JSON.parse(raw));
            server.config.logger.info(`feedback: saved ${note.id} (${note.kind})`);
            send(200, note);
          } catch (e) {
            send(400, { error: e.message });
          }
        });
      });
    },
  };
}
