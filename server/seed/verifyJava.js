// Trusted, repository-authored programs only. Never import this CLI from the API.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const version = spawnSync("javac", ["-version"], {
  encoding: "utf8",
  timeout: 5000,
});
if (version.error?.code === "ENOENT") {
  console.warn(
    "Skipping Java verification: javac not found. Install JDK 17+ and add its bin directory to PATH.",
  );
  process.exit(0);
}
if (version.error) throw version.error;
assert(
  Number((version.stdout + version.stderr).match(/javac (\d+)/)?.[1]) >= 17,
  "JDK 17+ required",
);
const dir = mkdtempSync(join(tmpdir(), "codenoir-"));
function run(code, bug = false) {
  writeFileSync(join(dir, "Main.java"), code);
  const opts = { cwd: dir, encoding: "utf8", timeout: 5000 };
  const compiled = spawnSync(
    "javac",
    ["--release", "17", "-encoding", "UTF-8", "Main.java"],
    opts,
  );
  if (compiled.error) throw compiled.error;
  assert.equal(compiled.status, 0, compiled.stderr);
  const result = spawnSync("java", ["-cp", ".", "Main"], opts);
  if (result.error) throw result.error;
  if (
    bug &&
    result.status !== 0 &&
    result.stderr.includes("Exception in thread")
  )
    return null;
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.replaceAll("\r\n", "\n").trim();
}
try {
  const seeds = new URL("./cases/", import.meta.url);
  for (const file of readdirSync(seeds).filter((f) => f.endsWith(".json"))) {
    const c = JSON.parse(readFileSync(new URL(file, seeds)));
    for (const k of c.clues) {
      console.info(file, k.id);
      const output = run(k.code, k.type === "find_bug");
      if (k.type === "interrogation")
        assert.deepEqual(
          output.split(/\r?\n/),
          k.claims.map((q) => q.id + "=" + q.actual),
        );
      if (k.type === "predict_output") {
        assert.equal(output, k.expectedOutput);
        assert.equal(output, k.options[k.answer.optionIndex]);
        assert.equal(k.options.filter((o) => o.trim() === output).length, 1);
      } else if (k.type === "find_bug") {
        const lines = k.code.split("\n");
        lines[k.answer.line - 1] = k.fixOptions[k.answer.fixIndex].replacement;
        assert.notEqual(output, k.expectedOutputAfterFix);
        assert.equal(run(lines.join("\n")), k.expectedOutputAfterFix);
      }
    }
    const log = run(c.replay.code);
    assert.equal(log, c.replay.expectedOutput);
    if (c.replay.static)
      assert.equal(
        log.split("\n").at(-1),
        c.replay.finalState,
        "Java final state",
      );
    console.info(file, "Java 17 verification passed");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
