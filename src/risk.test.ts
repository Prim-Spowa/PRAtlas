import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzePr, levelOf, sizeFactor } from "./risk.js";
import { findTests } from "./mapping.js";
import { toMarkdown, MARKER } from "./format.js";
import type { FileChange } from "./types.js";

const repo = [
  "front/src/app/cart.component.ts",
  "front/src/app/cart.component.spec.ts",
  "front/src/app/pay.service.ts",
  "front/src/app/pay.service.spec.ts",
  "front/cypress/e2e/cart.cy.ts",
  "front/cypress/e2e/checkout.cy.ts",
  "back/src/main/java/com/x/OrderController.java",
  "back/src/main/java/com/x/OrderService.java",
  "back/src/main/java/com/x/UserService.java",
  "back/src/test/java/com/x/OrderServiceTest.java",
  "back/src/test/java/com/x/OrderServiceIT.java",
];

const ch = (path: string, additions: number, deletions = 0, status: FileChange["status"] = "modified"): FileChange => ({ path, status, additions, deletions });

test("mapping Angular, JUnit et Cypress", () => {
  assert.deepEqual(findTests("front/src/app/cart.component.html", repo, "cart").unit, ["front/src/app/cart.component.spec.ts"]);
  assert.deepEqual(findTests("front/src/app/cart.component.ts", repo, "cart").e2e, ["front/cypress/e2e/cart.cy.ts"]);
  assert.deepEqual(findTests("back/src/main/java/com/x/OrderService.java", repo, "order").unit, [
    "back/src/test/java/com/x/OrderServiceTest.java",
    "back/src/test/java/com/x/OrderServiceIT.java",
  ]);
  assert.equal(findTests("back/src/main/java/com/x/UserService.java", repo, "user").suggested, "back/src/test/java/com/x/UserServiceTest.java");
});

test("niveaux et taille", () => {
  assert.ok(sizeFactor(100) > sizeFactor(1));
  assert.equal(levelOf(7), "high");
  assert.equal(levelOf(3.5), "medium");
  assert.equal(levelOf(3.4), "low");
});

test("carte de risque : sans test > test non modifié > test mis à jour", () => {
  const changes = [
    ch("back/src/main/java/com/x/UserService.java", 40, 10), // aucun test
    ch("front/src/app/pay.service.ts", 40, 10), // test existant, non modifié
    ch("front/src/app/cart.component.ts", 40, 10), // test modifié
    ch("front/src/app/cart.component.spec.ts", 20, 0),
    ch("front/src/app/cart.component.scss", 12, 3), // ignoré (style)
    ch("README.md", 3),
  ];
  const r = analyzePr(changes, repo);
  assert.deepEqual(r.files.map((f) => f.path), [
    "back/src/main/java/com/x/UserService.java",
    "front/src/app/pay.service.ts",
    "front/src/app/cart.component.ts",
  ]);
  const [user, pay, cart] = r.files;
  assert.equal(user.coverage, "none");
  assert.equal(user.level, "high");
  assert.equal(pay.coverage, "unchanged");
  assert.equal(cart.coverage, "updated");
  assert.equal(cart.level, "low");
  assert.equal(r.summary.overall, "high");
  assert.equal(r.summary.withoutTest, 1);
  assert.equal(r.summary.testFilesChanged, 1);
  assert.equal(r.summary.ignored, 2);
  assert.deepEqual(r.missingTests, [{ path: "back/src/main/java/com/x/UserService.java", suggestedTest: "back/src/test/java/com/x/UserServiceTest.java" }]);
  assert.ok(r.testsToRun.includes("front/src/app/pay.service.spec.ts"));
  assert.ok(r.testsToRun.includes("front/src/app/cart.component.spec.ts"));
  assert.ok(r.testsToRun.indexOf("front/src/app/pay.service.spec.ts") < r.testsToRun.indexOf("front/src/app/cart.component.spec.ts"));
});

test("un fichier supprimé pèse moins et ne réclame pas de test", () => {
  const r = analyzePr([ch("back/src/main/java/com/x/UserService.java", 0, 50, "deleted")], repo);
  assert.equal(r.files[0].suggestedTest, undefined);
  assert.ok(r.files[0].score < 7);
});

test("rendu Markdown : marqueur, tableau et listes", () => {
  const md = toMarkdown(analyzePr([ch("back/src/main/java/com/x/UserService.java", 40, 10)], repo));
  assert.ok(md.startsWith(MARKER));
  assert.match(md, /\| 🔴 \|/);
  assert.match(md, /Tests manquants/);
  assert.match(md, /UserServiceTest\.java/);
});

test("PR sans fichier source", () => {
  const r = analyzePr([ch("README.md", 5)], repo);
  assert.equal(r.summary.overall, "low");
  assert.match(toMarkdown(r), /Aucun fichier source/);
});
