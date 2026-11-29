import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";

const run = (repo: string, args: string[]) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

/** Diff entre la base et HEAD. Utilise `base...HEAD` (point de divergence) puis `base HEAD` en repli. */
export function getDiff(repo: string, base: string): string {
  try {
    return run(repo, ["diff", "--no-color", "-M", `${base}...HEAD`]);
  } catch {
    return run(repo, ["diff", "--no-color", "-M", base, "HEAD"]);
  }
}

const SKIP = new Set([".git", "node_modules", "target", "dist", "build", ".angular"]);

function walk(dir: string, root: string, out: string[]): void {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, root, out);
    else out.push(relative(root, full).replace(/\\/g, "/"));
  }
}

/** Fichiers du dépôt : `git ls-files`, ou parcours du dossier si ce n'est pas un dépôt Git. */
export function listRepoFiles(repo: string): string[] {
  try {
    return run(repo, ["ls-files"]).split("\n").filter(Boolean);
  } catch {
    const out: string[] = [];
    walk(repo, repo, out);
    return out;
  }
}
