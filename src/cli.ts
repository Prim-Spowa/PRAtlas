#!/usr/bin/env node
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseDiff } from "./diff.js";
import { toMarkdown, toText } from "./format.js";
import { getDiff, listRepoFiles } from "./git.js";
import { postComment, prFromEvent } from "./github.js";
import { analyzePr } from "./risk.js";

const HELP = `PRAtlas : carte de risque d'une pull request Angular + Spring Boot

Usage :
  pratlas [--base <réf>] [--repo <dossier>] [options]
  pratlas --diff <fichier|-> [--repo <dossier>] [options]

Options :
  --base <réf>        branche de comparaison (défaut : origin/main)
  --diff <fichier>    lit un diff unifié au lieu d'appeler git ("-" = entrée standard)
  --repo <dossier>    racine du dépôt (défaut : dossier courant)
  --format <f>        text (défaut), markdown ou json
  --output <fichier>  écrit le rendu dans un fichier au lieu de la console
  --comment           publie (ou met à jour) un commentaire sur la PR GitHub
  --pr <numéro>       numéro de PR (sinon lu dans l'événement GitHub Actions)
  --fail-on-high      code de sortie 1 si le risque global est élevé
  -h, --help          affiche cette aide

Pour --comment : variables GITHUB_TOKEN et GITHUB_REPOSITORY (fournies par GitHub Actions).`;

interface Opts {
  base: string;
  diff?: string;
  repo: string;
  format: "text" | "markdown" | "json";
  output?: string;
  comment: boolean;
  pr?: number;
  failOnHigh: boolean;
}

function fail(msg: string): never {
  console.error(`Erreur : ${msg}\n\n${HELP}`);
  process.exit(2);
}

export function parseArgs(argv: string[]): Opts {
  const o: Opts = { base: "origin/main", repo: ".", format: "text", comment: false, failOnHigh: false };
  const rest = [...argv];
  const need = (flag: string): string => {
    const v = rest.shift();
    if (v === undefined) fail(`${flag} attend une valeur`);
    return v;
  };
  while (rest.length) {
    const a = rest.shift() as string;
    if (a === "-h" || a === "--help") {
      console.log(HELP);
      process.exit(0);
    } else if (a === "--base") o.base = need(a);
    else if (a === "--diff") o.diff = need(a);
    else if (a === "--repo") o.repo = need(a);
    else if (a === "--format") {
      const f = need(a);
      if (f !== "text" && f !== "markdown" && f !== "json") fail("--format doit valoir text, markdown ou json");
      o.format = f;
    } else if (a === "--output") o.output = need(a);
    else if (a === "--comment") o.comment = true;
    else if (a === "--pr") {
      const n = Number(need(a));
      if (!Number.isInteger(n) || n < 1) fail("--pr doit être un numéro de pull request");
      o.pr = n;
    } else if (a === "--fail-on-high") o.failOnHigh = true;
    else fail(`argument inconnu : ${a}`);
  }
  return o;
}

async function main(): Promise<void> {
  const o = parseArgs(process.argv.slice(2));
  const repo = resolve(o.repo);

  let diffText: string;
  try {
    diffText = o.diff ? readFileSync(o.diff === "-" ? 0 : o.diff, "utf8") : getDiff(repo, o.base);
  } catch (e) {
    fail(`impossible d'obtenir le diff (${(e as Error).message.split("\n")[0]}). Vérifie --base ou utilise --diff.`);
  }

  const report = analyzePr(parseDiff(diffText), listRepoFiles(repo));
  const rendered = o.format === "json" ? JSON.stringify(report, null, 2) + "\n" : o.format === "markdown" ? toMarkdown(report) : toText(report) + "\n";
  if (o.output) writeFileSync(o.output, rendered);
  else process.stdout.write(rendered);

  if (o.comment) {
    const token = process.env.GITHUB_TOKEN;
    const slug = process.env.GITHUB_REPOSITORY;
    const pr = o.pr ?? prFromEvent();
    if (!token || !slug) fail("--comment demande GITHUB_TOKEN et GITHUB_REPOSITORY");
    if (!pr) fail("numéro de PR introuvable : utilise --pr ou lance l'outil sur un événement pull_request");
    const res = await postComment({ token, repo: slug, pr, apiUrl: process.env.GITHUB_API_URL }, toMarkdown(report));
    console.error(`Commentaire ${res === "created" ? "créé" : "mis à jour"} sur la PR #${pr}.`);
  }

  if (o.failOnHigh && report.summary.overall === "high") process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().catch((e: Error) => {
    console.error(`Erreur : ${e.message}`);
    process.exit(2);
  });
}
