import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "mck-"));
const sample = join(dir, "sample.srt");
writeFileSync(sample, `1\n00:00:00,000 --> 00:00:03,200\nനമസ്കാരം, ഇന്ന് നമ്മൾ കേരളത്തിലെ ഒരു ചെറിയ ഗ്രാമത്തിലേക്കാണ് പോകുന്നത്.\n\n2\n00:00:03,100 --> 00:00:06,000\nഅവർ പറഞ്ഞു, മഴ പെയ്താലും ഞാൻ പോകില്ല എന്ന്.\n`);

test("cli check reports overlap and exits 1", () => {
  const result = spawnSync(process.execPath, [CLI, "check", sample], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /overlap/);
});

test("cli check json + markdown formats", () => {
  const json = spawnSync(process.execPath, [CLI, "check", sample, "--format", "json"], { encoding: "utf8" });
  assert.equal(JSON.parse(json.stdout).cueCount, 2);
  const md = spawnSync(process.execPath, [CLI, "check", sample, "--format", "markdown"], { encoding: "utf8" });
  assert.match(md.stdout, /# Caption QC report/);
});

test("cli fix + convert + ass produce files", () => {
  const fixed = join(dir, "fixed.srt");
  const clean = join(dir,"clean.srt");
  writeFileSync(clean, readFileSync(sample,"utf8").replace("00:00:03,100","00:00:03,300"));
  execFileSync(process.execPath, [CLI, "fix", clean, fixed]);
  const check = spawnSync(process.execPath, [CLI, "check", fixed], { encoding: "utf8" });
  assert.equal(check.status, 0, check.stdout);

  const vtt = join(dir, "fixed.vtt");
  execFileSync(process.execPath, [CLI, "convert", fixed, vtt]);
  assert.match(readFileSync(vtt, "utf8"), /^WEBVTT/);

  const ass = join(dir, "fixed.ass");
  execFileSync(process.execPath, [CLI, "ass", fixed, ass, "--karaoke", "--profile", "720x1280"]);
  const assText = readFileSync(ass, "utf8");
  assert.match(assText, /PlayResX: 720/);
  assert.match(assText, /\{\\k\d+\}/);
});

test("cli help and unknown command", () => {
  assert.match(execFileSync(process.execPath, [CLI, "--help"], { encoding: "utf8" }), /malayalam-caption-kit/);
  assert.equal(spawnSync(process.execPath, [CLI, "bogus"], { encoding: "utf8" }).status, 2);
});

test("cli version and title help match the actual package and compiled catalog", () => {
  const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
  const catalog=JSON.parse(readFileSync(new URL("../catalog.json",import.meta.url),"utf8"));
  const run=(...args)=>execFileSync(process.execPath,[CLI,...args],{encoding:"utf8"});
  assert.equal(run("--version").trim(),pkg.version);
  const styles=run("title-styles").trim().split("\n").map(line=>line.split(":")[0]);
  const ids=catalog.title_styles.map(s=>s.id);
  assert.deepEqual([...styles].sort(),[...ids].sort());
  assert.ok(run("--help").includes("--title-style "+styles.join("|")));
});
