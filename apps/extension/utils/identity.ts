import { browser } from "wxt/browser";

// Anonymous voter identity: a 64-char hex SHA256 minted once on first use and
// persisted in browser.storage.local. Sent as the X-User-ID header on votes.

const VOTER_ID_STORAGE_KEY = "nsb_voter_id";
const VOTER_ID_HEX_LENGTH = 64;

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function mintVoterId(): Promise<string> {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const digest = await crypto.subtle.digest("SHA-256", randomBytes);
  return bufferToHex(digest);
}

function isValidVoterId(value: unknown): value is string {
  return typeof value === "string" && value.length === VOTER_ID_HEX_LENGTH;
}

// Returns the stored voter id, minting and persisting one on first call.
export async function getVoterId(): Promise<string> {
  const stored = await browser.storage.local.get(VOTER_ID_STORAGE_KEY);
  const existing = stored[VOTER_ID_STORAGE_KEY];
  if (isValidVoterId(existing)) return existing;

  const voterId = await mintVoterId();
  await browser.storage.local.set({ [VOTER_ID_STORAGE_KEY]: voterId });
  return voterId;
}
