import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDiff } from "./diff.js";

const DIFF = `diff --git a/src/app/cart.component.ts b/src/app/cart.component.ts
index 111..222 100644
--- a/src/app/cart.component.ts
+++ b/src/app/cart.component.ts
@@ -1,3 +1,4 @@
 import x;
-old
+new
+another
+++ not a header but content starting with +++
diff --git a/src/OldName.java b/src/NewName.java
similarity index 90%
rename from src/OldName.java
rename to src/NewName.java
@@ -1 +1 @@
-a
+b
diff --git a/README.md b/README.md
new file mode 100644
--- /dev/null
+++ b/README.md
@@ -0,0 +1,2 @@
+hello
+world
diff --git a/gone.txt b/gone.txt
deleted file mode 100644
--- a/gone.txt
+++ /dev/null
@@ -1 +0,0 @@
-bye
`;

test("compte les lignes et reconnaît ajout, suppression, renommage", () => {
  const c = parseDiff(DIFF);
  assert.equal(c.length, 4);
  assert.deepEqual(c[0], { path: "src/app/cart.component.ts", status: "modified", additions: 3, deletions: 1 });
  assert.equal(c[1].status, "renamed");
  assert.equal(c[1].path, "src/NewName.java");
  assert.equal(c[1].oldPath, "src/OldName.java");
  assert.deepEqual([c[2].status, c[2].additions], ["added", 2]);
  assert.deepEqual([c[3].status, c[3].deletions], ["deleted", 1]);
});

test("diff vide", () => assert.deepEqual(parseDiff(""), []));
