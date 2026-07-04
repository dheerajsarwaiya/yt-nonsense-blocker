// Single source of truth for the backend API host, shared by the extension code
// (utils/config.ts) and the manifest's host_permissions (wxt.config.ts). Selected
// by build mode: `wxt build` → production → PROD; `wxt dev` → development → DEV.
// To point at a different backend, change PROD_API_BASE_URL here.

export const DEV_API_BASE_URL = "http://localhost:3000";
export const PROD_API_BASE_URL = "https://api.nonsenseflag.com";

export function apiBaseUrlForMode(mode: string | undefined): string {
  return mode === "production" ? PROD_API_BASE_URL : DEV_API_BASE_URL;
}
