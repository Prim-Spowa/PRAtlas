import type { ChangeStatus, FileChange } from "./types.js";

/** Lit la sortie de `git diff` (format unifié) et compte les lignes ajoutées / supprimées par fichier. */
export function parseDiff(text: string): FileChange[] {
  const changes: FileChange[] = [];
  let cur: FileChange | null = null;
  let inHunk = false;

  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      const m = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
      const p = m ? m[2] : line.slice(11).split(" ").pop() ?? "";
      cur = { path: p, status: "modified", additions: 0, deletions: 0 };
      changes.push(cur);
      inHunk = false;
      continue;
    }
    if (!cur) continue;
    if (!inHunk) {
      if (line.startsWith("new file mode")) cur.status = "added";
      else if (line.startsWith("deleted file mode")) cur.status = "deleted";
      else if (line.startsWith("rename from ")) {
        cur.oldPath = line.slice("rename from ".length);
        cur.status = "renamed" as ChangeStatus;
      } else if (line.startsWith("rename to ")) cur.path = line.slice("rename to ".length);
      else if (line.startsWith("@@")) inHunk = true;
      continue;
    }
    if (line.startsWith("@@")) continue;
    if (line.startsWith("+")) cur.additions++;
    else if (line.startsWith("-")) cur.deletions++;
  }
  return changes;
}
