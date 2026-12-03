// ─── API client ──────────────────────────────────────────────────────────────
// Every call to the grading backend goes through authFetch(), which attaches
// the signed-in user's Firebase ID token as "Authorization: Bearer <token>".
// The backend verifies that token; the frontend is never the security authority.
import { signOut } from "firebase/auth";
import { auth } from "./firebase";

// Two backend services: L7 (DSP/MLCC/AIDI) and L5 Data Engineer (1.5–7.3).
// The selected module determines which service handles the request.
// Override per environment with REACT_APP_L7_API_URL / REACT_APP_L5_API_URL.
const L7_API_URL =
  process.env.REACT_APP_L7_API_URL || "https://kb-chatbot-api-937599122816.europe-west2.run.app";
const L5_API_URL =
  process.env.REACT_APP_L5_API_URL || "https://kb-chatbot-api-l5-937599122816.europe-west2.run.app";

export const L5_MODULES = ["1.5", "2.3", "3.3", "4.3", "5.3", "6.3", "7.3"];

export const apiUrlFor = (moduleCode) => (L5_MODULES.includes(moduleCode) ? L5_API_URL : L7_API_URL);

async function send(url, options, forceRefresh) {
  const user = auth.currentUser;
  if (!user) throw new Error("You are signed out. Please sign in again.");
  // The SDK returns a cached token and refreshes it automatically near expiry.
  const token = await user.getIdToken(forceRefresh);
  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, { ...options, headers });
}

export async function authFetch(url, options = {}) {
  let res = await send(url, options, false);
  if (res.status === 401) {
    // The token may have been revoked or gone stale: refresh once and retry.
    res = await send(url, options, true);
  }
  if (res.status === 401) {
    // Still rejected, so the session is no longer valid. Return to sign-in.
    await signOut(auth);
    throw new Error("Your session has expired. Please sign in again.");
  }
  return res;
}
