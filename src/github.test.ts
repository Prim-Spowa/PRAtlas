import { test } from "node:test";
import assert from "node:assert/strict";
import { postComment } from "./github.js";
import { MARKER } from "./format.js";

type Call = { url: string; method: string; body?: string };

function fakeFetch(existing: { id: number; body: string }[]) {
  const calls: Call[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
    const ok = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
    return !init?.method || init.method === "GET" ? ok(existing) : ok({});
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const target = { token: "t", repo: "o/r", pr: 7, apiUrl: "https://api.test" };

test("crée le commentaire s'il n'existe pas", async () => {
  const { fn, calls } = fakeFetch([{ id: 1, body: "autre" }]);
  assert.equal(await postComment(target, `${MARKER}\nhello`, fn), "created");
  assert.equal(calls[1].method, "POST");
  assert.equal(calls[1].url, "https://api.test/repos/o/r/issues/7/comments");
});

test("met à jour le commentaire PRAtlas existant", async () => {
  const { fn, calls } = fakeFetch([{ id: 1, body: "autre" }, { id: 42, body: `${MARKER}\nancien` }]);
  assert.equal(await postComment(target, `${MARKER}\nnouveau`, fn), "updated");
  assert.equal(calls[1].method, "PATCH");
  assert.equal(calls[1].url, "https://api.test/repos/o/r/issues/comments/42");
});

test("erreur HTTP : lève une erreur claire", async () => {
  const fn = (async () => new Response("no", { status: 403 })) as unknown as typeof fetch;
  await assert.rejects(postComment(target, "x", fn), /403/);
});
