import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const cli = resolve(import.meta.dirname, "cli.js");

function git(cwd: string, ...args: string[]) {
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, stdio: "ignore" });
}
function put(root: string, rel: string, content: string) {
  const f = join(root, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, content);
}

/** Dépôt fullstack minimal : base sur « main », puis une branche de PR. */
function fixture(): string {
  const d = mkdtempSync(join(tmpdir(), "pratlas-"));
  git(d, "init", "-q", "-b", "main");
  put(d, "front/src/app/cart.component.ts", "export class Cart {}\n");
  put(d, "front/src/app/cart.component.spec.ts", "describe('cart', () => {});\n");
  put(d, "back/src/main/java/com/x/OrderService.java", "class OrderService {}\n");
  put(d, "back/src/main/java/com/x/UserService.java", "class UserService {}\n");
  put(d, "back/src/test/java/com/x/OrderServiceTest.java", "class OrderServiceTest {}\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "base");
  git(d, "checkout", "-q", "-b", "feature");
  put(d, "front/src/app/cart.component.ts", "export class Cart { total() { return 1; } }\n");
  put(d, "back/src/main/java/com/x/UserService.java", "class UserService {\n  void a() {}\n  void b() {}\n  void c() {}\n}\n");
  put(d, "back/src/main/java/com/x/OrderService.java", "class OrderService { int x; }\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "pr");
  return d;
}

test("sur un vrai dépôt git : sortie JSON", () => {
  const d = fixture();
  const r = spawnSync(process.execPath, [cli, "--repo", d, "--base", "main", "--format", "json"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const rep = JSON.parse(r.stdout);
  assert.equal(rep.summary.sourceFiles, 3);
  const user = rep.files.find((f: { path: string }) => f.path.endsWith("UserService.java"));
  assert.equal(user.coverage, "none");
  assert.equal(rep.files[0].path, "back/src/main/java/com/x/UserService.java");
  const order = rep.files.find((f: { path: string }) => f.path.endsWith("OrderService.java"));
  assert.equal(order.coverage, "unchanged");
  assert.ok(rep.testsToRun.includes("back/src/test/java/com/x/OrderServiceTest.java"));
});

test("--diff depuis un fichier, sortie Markdown", () => {
  const d = fixture();
  const diff = execFileSync("git", ["-C", d, "diff", "main...HEAD"], { encoding: "utf8" });
  const f = join(d, "pr.diff");
  writeFileSync(f, diff);
  const r = spawnSync(process.execPath, [cli, "--repo", d, "--diff", f, "--format", "markdown"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pratlas-comment/);
  assert.match(r.stdout, /UserServiceTest\.java/);
});

test("--fail-on-high : code 1 quand le risque est élevé", () => {
  const d = fixture();
  const r = spawnSync(process.execPath, [cli, "--repo", d, "--base", "main", "--fail-on-high"], { encoding: "utf8" });
  assert.equal(r.status, 1);
});

test("base introuvable : code 2 avec message", () => {
  const d = fixture();
  const r = spawnSync(process.execPath, [cli, "--repo", d, "--base", "nexiste-pas"], { encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /diff/);
});

test("--comment sans jeton : code 2", () => {
  const d = fixture();
  const env = { ...process.env };
  delete env.GITHUB_TOKEN;
  delete env.GITHUB_REPOSITORY;
  const r = spawnSync(process.execPath, [cli, "--repo", d, "--base", "main", "--comment"], { encoding: "utf8", env });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /GITHUB_TOKEN/);
});
