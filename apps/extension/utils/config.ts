// Base URL of the NSB API. Override at build time with WXT_API_BASE_URL; defaults
// to the local dev server. Keep host_permissions (wxt.config.ts) in sync with this.
export const API_BASE_URL: string =
  import.meta.env.WXT_API_BASE_URL ?? "http://localhost:3000";
