import { createContext } from "@07-YT-Nonsense-blocker-extension/api/context";
import { appRouter } from "@07-YT-Nonsense-blocker-extension/api/routers/index";
import { auth } from "@07-YT-Nonsense-blocker-extension/auth";
import { env } from "@07-YT-Nonsense-blocker-extension/env/server";
import { trpcServer } from "@hono/trpc-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { apiV1 } from "./routes/api-v1";

const app = new Hono();

app.use(logger());

// Mounted BEFORE the global cors below: the /api/v1 router carries its own
// permissive cors and terminates its requests, so the global credentialed cors
// never runs for the anonymous, cookie-less extension API.
app.route("/api/v1", apiV1);

app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, context) => {
      return createContext({ context });
    },
  }),
);

app.get("/", (c) => {
  return c.text("OK");
});

export default app;
