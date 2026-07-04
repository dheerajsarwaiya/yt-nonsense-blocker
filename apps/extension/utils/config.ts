import { apiBaseUrlForMode } from "../api-config";

// Base URL of the NonsenseFlag API — production host in a `wxt build`, localhost in
// `wxt dev`. host_permissions (wxt.config.ts) is derived from the same source.
export const API_BASE_URL: string = apiBaseUrlForMode(import.meta.env.MODE);
