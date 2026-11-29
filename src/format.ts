import type { Coverage, Level, Report } from "./types.js";

export const MARKER = "<!-- pratlas-comment -->";

const ICON: Record<Level, string> = { high: "🔴", medium: "🟠", low: "🟢" };
const LABEL: Record<Level, string> = { high: "élevé", medium: "moyen", low: "faible" };
const COV: Record<Coverage, string> = { none: "aucun test", unchanged: "test existant, non modifié", updated: "test mis à jour" };

const cell = (s: string) => s.replace(/\|/g, "\\|");

export function toText(r: Report): string {
  const s = r.summary;
  const out: string[] = [];
  out.push(`PRAtlas : risque global ${LABEL[s.overall]} · ${s.sourceFiles} fichiers analysés sur ${s.filesChanged}`);
  out.push(`  🔴 ${s.high} · 🟠 ${s.medium} · 🟢 ${s.low} · sans test : ${s.withoutTest} · tests modifiés : ${s.testFilesChanged}`);
  if (r.files.length) {
    out.push("", "Carte de risque :");
    for (const f of r.files) out.push(`  ${ICON[f.level]} ${String(f.score).padStart(5)}  ${f.path}  (${f.linesChanged} lignes, ${COV[f.coverage]})`);
  }
  if (r.testsToRun.length) {
    out.push("", "Tests à relancer en priorité :");
    r.testsToRun.forEach((t, i) => out.push(`  ${i + 1}. ${t}`));
  }
  if (r.missingTests.length) {
    out.push("", "Tests manquants :");
    for (const m of r.missingTests) out.push(`  ${m.path}\n    → à créer : ${m.suggestedTest}`);
  }
  return out.join("\n");
}

export function toMarkdown(r: Report): string {
  const s = r.summary;
  const out: string[] = [MARKER];
  out.push("## 🗺️ PRAtlas : carte de risque de la pull request", "");
  out.push(
    `**Risque global : ${ICON[s.overall]} ${LABEL[s.overall]}** · ${s.sourceFiles} fichiers analysés sur ${s.filesChanged} · 🔴 ${s.high} · 🟠 ${s.medium} · 🟢 ${s.low} · ${s.withoutTest} sans test · ${s.testFilesChanged} fichier(s) de test modifié(s)`,
  );
  if (r.files.length) {
    out.push("", "### Fichiers classés par risque", "", "| Risque | Score | Fichier | Lignes | Couverture | Tests liés |", "|:--:|--:|---|--:|---|---|");
    for (const f of r.files) {
      const tests = [...f.unitTests.map((t) => `\`${cell(t)}\``), ...f.e2eTests.map((t) => `\`${cell(t)}\` _(probable)_`)].join("<br>");
      out.push(`| ${ICON[f.level]} | ${f.score} | \`${cell(f.path)}\` | ${f.linesChanged} | ${COV[f.coverage]} | ${tests || "—"} |`);
    }
  } else {
    out.push("", "Aucun fichier source à analyser dans cette pull request.");
  }
  if (r.testsToRun.length) {
    out.push("", "### Tests à relancer en priorité", "");
    r.testsToRun.forEach((t, i) => out.push(`${i + 1}. \`${t}\``));
  }
  if (r.missingTests.length) {
    out.push("", "### Tests manquants", "");
    for (const m of r.missingTests) out.push(`- \`${m.path}\` → créer \`${m.suggestedTest}\``);
  }
  out.push("", "<sub>Score = poids du type de fichier × taille du changement × facteur de couverture. Les tests Cypress sont rapprochés par le nom fonctionnel (heuristique).</sub>");
  return out.join("\n") + "\n";
}
