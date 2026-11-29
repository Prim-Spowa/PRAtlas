import { readFileSync } from "node:fs";
import { MARKER } from "./format.js";

type FetchFn = typeof fetch;

export interface CommentTarget {
  token: string;
  /** « propriétaire/dépôt » */
  repo: string;
  pr: number;
  apiUrl?: string;
}

/** Retrouve le numéro de PR depuis l'événement GitHub Actions (GITHUB_EVENT_PATH). */
export function prFromEvent(path = process.env.GITHUB_EVENT_PATH): number | undefined {
  if (!path) return undefined;
  try {
    const ev = JSON.parse(readFileSync(path, "utf8")) as { pull_request?: { number?: number }; number?: number };
    return ev.pull_request?.number ?? ev.number;
  } catch {
    return undefined;
  }
}

/**
 * Publie le commentaire sur la PR. S'il existe déjà un commentaire PRAtlas, il est mis à jour
 * (un seul commentaire par PR, pas de spam à chaque push).
 */
export async function postComment(t: CommentTarget, body: string, fetchFn: FetchFn = fetch): Promise<"created" | "updated"> {
  const api = (t.apiUrl ?? "https://api.github.com").replace(/\/$/, "");
  const headers = {
    Authorization: `Bearer ${t.token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "pratlas",
  };
  const base = `${api}/repos/${t.repo}`;

  let existing: number | undefined;
  for (let page = 1; page <= 10 && existing === undefined; page++) {
    const res = await fetchFn(`${base}/issues/${t.pr}/comments?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub a répondu ${res.status} en listant les commentaires`);
    const list = (await res.json()) as { id: number; body?: string }[];
    existing = list.find((c) => c.body?.includes(MARKER))?.id;
    if (list.length < 100) break;
  }

  const res = existing
    ? await fetchFn(`${base}/issues/comments/${existing}`, { method: "PATCH", headers, body: JSON.stringify({ body }) })
    : await fetchFn(`${base}/issues/${t.pr}/comments`, { method: "POST", headers, body: JSON.stringify({ body }) });
  if (!res.ok) throw new Error(`GitHub a répondu ${res.status} en publiant le commentaire`);
  return existing ? "updated" : "created";
}
