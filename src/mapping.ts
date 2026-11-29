import { classify } from "./classify.js";

export interface TestMatch {
  unit: string[];
  e2e: string[];
  /** Chemin conseillé pour un test à créer si aucun n'existe. */
  suggested?: string;
}

const dirOf = (p: string) => p.slice(0, p.lastIndexOf("/") + 1);
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);

/** Cherche, parmi les fichiers du dépôt, les tests qui correspondent à un fichier source. */
export function findTests(path: string, repoFiles: string[], feature?: string): TestMatch {
  const files = new Set(repoFiles);
  const unit: string[] = [];
  let suggested: string | undefined;
  const name = baseOf(path);
  const dir = dirOf(path);

  if (/\.(component\.(ts|html|scss|css|sass|less))$/.test(name)) {
    // Angular : foo.component.{ts,html,scss} → foo.component.spec.ts
    const spec = `${dir}${name.replace(/\.(ts|html|scss|css|sass|less)$/, "")}.spec.ts`;
    if (files.has(spec)) unit.push(spec);
    suggested = spec;
  } else if (/\.ts$/.test(name)) {
    const spec = `${dir}${name.replace(/\.ts$/, "")}.spec.ts`;
    if (files.has(spec)) unit.push(spec);
    suggested = spec;
  } else if (/\.java$/.test(name) && /(^|\/)src\/main\/java\//.test(path)) {
    // Spring Boot : src/main/java/.../Foo.java → src/test/java/.../Foo{Test,Tests,IT}.java
    const testDir = dir.replace(/src\/main\/java\//, "src/test/java/");
    const cls = name.replace(/\.java$/, "");
    for (const suffix of ["Test", "Tests", "IT", "IntegrationTest"]) {
      const candidate = `${testDir}${cls}${suffix}.java`;
      if (files.has(candidate)) unit.push(candidate);
    }
    suggested = `${testDir}${cls}Test.java`;
  }

  // Cypress : heuristique par nom fonctionnel (checkout.component.ts → cypress/e2e/checkout.cy.ts).
  const e2e: string[] = [];
  if (feature && feature.length >= 3) {
    for (const f of repoFiles) {
      if (classify(f).kind !== "test-cypress") continue;
      const tokens = f.toLowerCase().split(/[^a-z0-9]+/);
      const featureTokens = feature.split("-");
      if (featureTokens.every((t) => tokens.includes(t) || tokens.some((x) => x === t + "s" || x + "s" === t))) e2e.push(f);
    }
  }
  return { unit, e2e: e2e.sort(), suggested };
}
