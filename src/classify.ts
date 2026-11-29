import type { Classified, Kind } from "./types.js";

const base = (p: string) => p.slice(p.lastIndexOf("/") + 1);

function stripExt(name: string): string {
  return name.replace(/\.(component|service|guard|pipe|directive|interceptor|resolver|module|routes|model|spec|cy)?\.?(ts|js|html|scss|css|sass|less|java)$/, "");
}

function lowerFeature(s: string): string {
  return s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** Classe un fichier modifié (Angular, Spring Boot, tests, configuration…). */
export function classify(path: string): Classified {
  const p = path.replace(/\\/g, "/");
  const name = base(p);

  // --- Tests -----------------------------------------------------------------------
  if (/\.spec\.(ts|js)$/.test(name)) return { kind: "test-jasmine", isTest: true, weight: 0 };
  if (/\.cy\.(ts|js|tsx|jsx)$/.test(name) || /(^|\/)cypress\/(e2e|integration)\//.test(p))
    return { kind: "test-cypress", isTest: true, weight: 0 };
  if (/(^|\/)src\/test\/java\//.test(p) || /(Test|Tests|IT)\.java$/.test(name))
    return { kind: "test-junit", isTest: true, weight: 0 };
  if (/(^|\/)src\/test\//.test(p)) return { kind: "test-junit", isTest: true, weight: 0 };

  // --- Spring Boot -----------------------------------------------------------------
  if (name.endsWith(".java")) {
    const cls = name.replace(/\.java$/, "");
    const mk = (kind: Kind, weight: number, suffix?: RegExp): Classified => ({
      kind,
      isTest: false,
      weight,
      feature: lowerFeature(suffix ? cls.replace(suffix, "") : cls),
    });
    if (/(Security|Auth|Jwt|Oauth|Cors)/i.test(cls)) return mk("spring-config", 4);
    if (/Controller$/.test(cls)) return mk("spring-controller", 3, /Controller$/);
    if (/(Service|ServiceImpl)$/.test(cls)) return mk("spring-service", 3, /(ServiceImpl|Service)$/);
    if (/Repository$/.test(cls)) return mk("spring-repository", 3, /Repository$/);
    if (/(Config|Configuration|Properties)$/.test(cls)) return mk("spring-config", 2, /(Configuration|Config|Properties)$/);
    if (/(Entity|Model)$/.test(cls) || /\/(entity|entities|domain|model)\//.test(p)) return mk("spring-entity", 2, /(Entity|Model)$/);
    return mk("java-other", 1.5);
  }

  // --- Angular ---------------------------------------------------------------------
  const ng = (kind: Kind, weight: number): Classified => ({ kind, isTest: false, weight, feature: lowerFeature(stripExt(name)) });
  if (/\.component\.ts$/.test(name)) return ng("angular-component", 2);
  if (/\.component\.(html)$/.test(name)) return ng("angular-template", 1.5);
  if (/\.component\.(scss|css|sass|less)$/.test(name)) return ng("angular-style", 0);
  if (/\.(service|interceptor|resolver)\.ts$/.test(name)) return ng("angular-service", 3);
  if (/\.guard\.ts$/.test(name)) return ng("angular-guard", 3);
  if (/\.(pipe|directive)\.ts$/.test(name)) return ng("angular-pipe", 1.5);
  if (/(\.routes|-routing\.module|\.routing)\.ts$/.test(name) || name === "app.routes.ts") return ng("angular-routing", 2);
  if (/\.(model|interface|enum|types?)\.ts$/.test(name) || /\.d\.ts$/.test(name)) return ng("angular-model", 0.5);
  if (/\.module\.ts$/.test(name)) return ng("angular-other", 1.5);
  if (/\.(ts|tsx)$/.test(name) && !/(^|\/)(cypress|e2e)\//.test(p)) return ng("angular-other", 1.5);

  // --- Configuration, docs, autres -------------------------------------------------
  if (/^(pom\.xml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|package\.json|angular\.json|tsconfig.*\.json|Dockerfile|docker-compose.*\.ya?ml)$/.test(name)
    || /^application.*\.(ya?ml|properties)$/.test(name) || /(^|\/)\.github\/workflows\//.test(p) || /(^|\/)environments?\//.test(p))
    return { kind: "config", isTest: false, weight: 2 };
  if (/\.(md|txt|png|jpe?g|svg|gif|ico|lock)$/.test(name) || name === "package-lock.json") return { kind: "docs", isTest: false, weight: 0 };
  if (/\.(scss|css|sass|less)$/.test(name)) return { kind: "angular-style", isTest: false, weight: 0 };
  if (/\.html$/.test(name)) return { kind: "angular-template", isTest: false, weight: 1, feature: lowerFeature(stripExt(name)) };
  return { kind: "other", isTest: false, weight: 0.5 };
}
