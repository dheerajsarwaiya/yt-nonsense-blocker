// Base URL of the NonsenseFlag API. Defaults to the local dev server; a production
// build picks up WXT_API_BASE_URL from .env.production (see package.json `build`).
// The server's /api/v1 sends CORS `*`, so the content-script fetch reaches it whether
// or not the host is in host_permissions.
export const API_BASE_URL: string =
  import.meta.env.WXT_API_BASE_URL ?? "http://localhost:3000";
