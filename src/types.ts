export type ChangeStatus = "added" | "modified" | "deleted" | "renamed";

export interface FileChange {
  path: string;
  oldPath?: string;
  status: ChangeStatus;
  additions: number;
  deletions: number;
}

export type Kind =
  | "angular-component"
  | "angular-template"
  | "angular-style"
  | "angular-service"
  | "angular-guard"
  | "angular-pipe"
  | "angular-routing"
  | "angular-model"
  | "angular-other"
  | "spring-controller"
  | "spring-service"
  | "spring-repository"
  | "spring-config"
  | "spring-entity"
  | "java-other"
  | "test-jasmine"
  | "test-cypress"
  | "test-junit"
  | "config"
  | "docs"
  | "other";

export interface Classified {
  kind: Kind;
  isTest: boolean;
  /** Poids de risque de base (0 = ignoré dans la carte). */
  weight: number;
  /** Nom fonctionnel (« order » pour OrderController) servant à retrouver les tests Cypress. */
  feature?: string;
}

/** Couverture du fichier par les tests : aucun test / test existant non modifié / test modifié dans la PR. */
export type Coverage = "none" | "unchanged" | "updated";
export type Level = "high" | "medium" | "low";

export interface FileRisk {
  path: string;
  status: ChangeStatus;
  kind: Kind;
  linesChanged: number;
  coverage: Coverage;
  score: number;
  level: Level;
  /** Tests unitaires / d'intégration qui portent le même nom (existants dans le dépôt). */
  unitTests: string[];
  /** Tests Cypress dont le nom évoque la même fonctionnalité (heuristique). */
  e2eTests: string[];
  /** Test à créer si aucun n'existe. */
  suggestedTest?: string;
}

export interface Report {
  version: 1;
  summary: {
    filesChanged: number;
    sourceFiles: number;
    testFilesChanged: number;
    ignored: number;
    overall: Level;
    high: number;
    medium: number;
    low: number;
    withoutTest: number;
  };
  files: FileRisk[];
  /** Tests à relancer en priorité, dans l'ordre. */
  testsToRun: string[];
  /** Fichiers à risque sans aucun test. */
  missingTests: { path: string; suggestedTest: string }[];
  ignored: string[];
}
