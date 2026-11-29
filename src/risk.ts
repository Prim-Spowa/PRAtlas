import { classify } from "./classify.js";
import { findTests } from "./mapping.js";
import type { Coverage, FileChange, FileRisk, Level, Report } from "./types.js";

export const HIGH = 7;
export const MEDIUM = 3.5;

/** Plus un changement est gros, plus il pèse (progression logarithmique). */
export function sizeFactor(lines: number): number {
  return 1 + Math.log10(1 + Math.max(0, lines)) / 1.5;
}

const COVERAGE_FACTOR: Record<Coverage, number> = { none: 2, unchanged: 1.4, updated: 0.6 };

export function levelOf(score: number): Level {
  return score >= HIGH ? "high" : score >= MEDIUM ? "medium" : "low";
}

const RANK: Record<Level, number> = { high: 3, medium: 2, low: 1 };

/**
 * Construit la carte de risque d'une pull request.
 * @param changes  fichiers modifiés (issus du diff)
 * @param repoFiles tous les fichiers suivis du dépôt (pour retrouver les tests existants)
 */
export function analyzePr(changes: FileChange[], repoFiles: string[]): Report {
  const touched = new Set(changes.filter((c) => c.status !== "deleted").map((c) => c.path));
  const files: FileRisk[] = [];
  const ignored: string[] = [];
  let testFilesChanged = 0;

  for (const ch of changes) {
    const cl = classify(ch.path);
    if (cl.isTest) {
      testFilesChanged++;
      continue;
    }
    if (cl.weight === 0) {
      ignored.push(ch.path);
      continue;
    }
    const match = findTests(ch.path, repoFiles, cl.feature);
    const lines = ch.additions + ch.deletions;
    const hasUnit = match.unit.length > 0;
    const unitTouched = match.unit.some((t) => touched.has(t));
    const e2eTouched = match.e2e.some((t) => touched.has(t));
    const hasAnyTest = hasUnit || match.e2e.length > 0;
    const coverage: Coverage = unitTouched || e2eTouched ? "updated" : hasAnyTest ? "unchanged" : "none";
    // Un fichier supprimé ne demande plus de test : on réduit son poids.
    const deletedFactor = ch.status === "deleted" ? 0.4 : 1;
    const score = Math.round(cl.weight * sizeFactor(lines) * COVERAGE_FACTOR[coverage] * deletedFactor * 10) / 10;
    files.push({
      path: ch.path,
      status: ch.status,
      kind: cl.kind,
      linesChanged: lines,
      coverage,
      score,
      level: levelOf(score),
      unitTests: match.unit,
      e2eTests: match.e2e,
      suggestedTest: coverage === "none" && cl.weight >= 1.5 && ch.status !== "deleted" ? match.suggested : undefined,
    });
  }

  files.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));

  // Tests à relancer : ceux qui correspondent aux fichiers modifiés (les plus risqués d'abord) puis les tests modifiés.
  const testsToRun: string[] = [];
  const push = (t: string) => {
    if (!testsToRun.includes(t)) testsToRun.push(t);
  };
  for (const f of files) {
    f.unitTests.forEach(push);
    f.e2eTests.forEach(push);
  }
  for (const ch of changes) if (classify(ch.path).isTest && ch.status !== "deleted") push(ch.path);

  const missingTests = files
    .filter((f) => f.suggestedTest)
    .map((f) => ({ path: f.path, suggestedTest: f.suggestedTest as string }));

  const count = (l: Level) => files.filter((f) => f.level === l).length;
  const overall: Level = files.reduce<Level>((acc, f) => (RANK[f.level] > RANK[acc] ? f.level : acc), "low");

  return {
    version: 1,
    summary: {
      filesChanged: changes.length,
      sourceFiles: files.length,
      testFilesChanged,
      ignored: ignored.length,
      overall,
      high: count("high"),
      medium: count("medium"),
      low: count("low"),
      withoutTest: files.filter((f) => f.coverage === "none").length,
    },
    files,
    testsToRun,
    missingTests,
    ignored,
  };
}
