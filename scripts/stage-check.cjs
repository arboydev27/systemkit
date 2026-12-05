#!/usr/bin/env node
// Checks animated lesson stages: node scripts/stage-check.cjs <chapter-id> [lesson-file ...]
// With no lesson files it checks every scene the chapter's index.ts lists, and names scene files it doesn't list yet as not wired.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }, fileName: filename });
  module._compile(output.outputText, filename);
};
const [chapter, ...only] = process.argv.slice(2);
if (!chapter) { console.error("Usage: node scripts/stage-check.cjs <chapter-id> [lesson-file ...]"); process.exit(2); }
const { validateScene } = require(path.join(root, "src/lib/lesson-stage/validate.ts"));
// framework and estimation play method stages (a decision flow or a calculator), checked by their own rules
const { isMethodScene, validateMethodScene, calcValues, defaultInputs, formatCalc } = require(path.join(root, "src/lib/lesson-stage/method.ts"));
const dir = path.join(root, "src/content/lesson-stage", chapter);
if (!fs.existsSync(path.join(dir, "index.ts"))) { console.error(`No ${path.relative(root, path.join(dir, "index.ts"))}`); process.exit(2); }
const staged = require(path.join(dir, "index.ts")).staged;
const sceneFiles = fs.readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "index.ts").map((f) => f.replace(/\.ts$/, ""));
const files = only.length ? only : staged;
let failed = false, written = 0;
for (const name of files) {
  const file = path.join(dir, `${name}.ts`);
  if (!fs.existsSync(file)) { console.log(`${name}: missing ${path.relative(root, file)}`); failed = true; continue; }
  // The scene is the first export with an id, steps and nodes (or a method scene's kind), as the player finds it.
  const scene = Object.values(require(file)).find((value) => value && typeof value === "object" && "id" in value && "steps" in value && ("nodes" in value || isMethodScene(value)));
  if (!scene) { console.log(`${name}: exports no scene`); failed = true; continue; }
  written++;
  const method = isMethodScene(scene);
  const problems = method ? validateMethodScene(scene) : validateScene(scene);
  if (scene.id !== name) problems.push(`${name}: scene id "${scene.id}" should match its file name`);
  const size = !method ? `${scene.nodes.length} parts`
    : scene.kind === "flow" ? `flow, ${scene.lanes.length} lanes, ${scene.steps.reduce((n, s) => n + (s.cards ?? []).length + Math.max(0, ...s.options.map((o) => (o.cards ?? []).length)), 0)} cards at most, ${scene.steps.filter((s) => s.options.length > 1).length} choices`
    : `calculator, ${scene.inputs.length} inputs, ${scene.rows.length} rows, ${scene.chart.kind} chart`;
  console.log(`${name}: ${scene.steps.length} steps, ${size}${problems.length ? "" : ", ok"}`);
  if (method && scene.kind === "calc" && !problems.length) {
    const v = calcValues(scene, defaultInputs(scene));
    console.log(`  ${scene.rows.map((r) => `${r.label} ${formatCalc(v[r.id], r.format)} ${r.unit}`).join(" · ")}`);
  }
  for (const p of problems) console.log(`  - ${p}`);
  if (problems.length) failed = true;
}
if (!only.length) for (const name of sceneFiles.filter((n) => !staged.includes(n))) console.log(`${name}: not wired (add it to index.ts and player.tsx)`);
console.log(failed ? "Problems found." : `${written} scene(s) passed.`);
process.exit(failed ? 1 : 0);
