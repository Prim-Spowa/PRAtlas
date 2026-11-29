import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "./classify.js";

const k = (p: string) => classify(p).kind;

test("tests : Jasmine, Cypress, JUnit", () => {
  assert.equal(k("front/src/app/cart.component.spec.ts"), "test-jasmine");
  assert.equal(k("front/cypress/e2e/checkout.cy.ts"), "test-cypress");
  assert.equal(k("back/src/test/java/com/x/OrderServiceTest.java"), "test-junit");
  assert.equal(k("back/src/test/java/com/x/OrderIT.java"), "test-junit");
  assert.ok(classify("a.spec.ts").isTest);
});

test("Angular", () => {
  assert.equal(k("src/app/cart.component.ts"), "angular-component");
  assert.equal(k("src/app/cart.component.html"), "angular-template");
  assert.equal(k("src/app/cart.component.scss"), "angular-style");
  assert.equal(classify("src/app/cart.component.scss").weight, 0);
  assert.equal(k("src/app/auth.guard.ts"), "angular-guard");
  assert.equal(k("src/app/api.service.ts"), "angular-service");
  assert.equal(k("src/app/app.routes.ts"), "angular-routing");
  assert.equal(k("src/app/user.model.ts"), "angular-model");
});

test("Spring Boot", () => {
  assert.equal(k("back/src/main/java/com/x/OrderController.java"), "spring-controller");
  assert.equal(classify("back/src/main/java/com/x/OrderController.java").feature, "order");
  assert.equal(k("back/src/main/java/com/x/OrderServiceImpl.java"), "spring-service");
  assert.equal(k("back/src/main/java/com/x/OrderRepository.java"), "spring-repository");
  assert.equal(k("back/src/main/java/com/x/SecurityConfig.java"), "spring-config");
  assert.ok(classify("back/src/main/java/com/x/SecurityConfig.java").weight > classify("back/src/main/java/com/x/OrderController.java").weight);
});

test("configuration et documentation", () => {
  assert.equal(k("pom.xml"), "config");
  assert.equal(k("back/src/main/resources/application-prod.yml"), "config");
  assert.equal(k(".github/workflows/ci.yml"), "config");
  assert.equal(classify("README.md").weight, 0);
  assert.equal(classify("package-lock.json").weight, 0);
});
