import assert from "node:assert/strict";
export function lintJava(k) {
  assert.equal(k.language, "java");
  const lines = k.code.split("\n");
  assert(lines.length <= 30, "More than 30 Java lines");
  const code = k.code.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    " ",
  );
  assert.match(code, /\bpublic\s+class\s+Main\b/);
  assert.match(
    code,
    /\bpublic\s+static\s+void\s+main\s*\(\s*String\s*\[\s*\]\s+args\s*\)/,
  );
  const stack = [];
  for (const char of code) {
    if ("({".includes(char)) stack.push(char);
    if (")}".includes(char))
      assert.equal(
        stack.pop(),
        char === ")" ? "(" : "{",
        "Unbalanced Java delimiters",
      );
  }
  assert.equal(stack.length, 0, "Unbalanced Java delimiters");
  if (k.type === "find_bug") {
    assert(k.answer.line >= 1 && k.answer.line <= lines.length);
    assert.equal(k.options.length, k.fixOptions.length);
    for (const [i, f] of k.fixOptions.entries()) {
      assert(f.replacement.trim() && !f.replacement.includes("\n"));
      assert.equal(f.replacement.trim(), k.options[i]);
      assert.equal(f.label, k.options[i]);
    }
    assert.equal(typeof k.expectedOutputAfterFix, "string");
  }
  if (k.type === "predict_output")
    assert.equal(k.expectedOutput, k.options[k.answer.optionIndex]);
}
