export function java(main, helpers = "") {
  return [
    "import java.util.*;",
    "public class Main {",
    ...(helpers ? [helpers] : []),
    "  public static void main(String[] args) {",
    ...main.split("\n").map((l) => "    " + l),
    "  }",
    "}",
  ].join("\n");
}
export function line(code, fragment) {
  const n = code.split("\n").findIndex((l) => l.includes(fragment));
  if (n < 0) throw Error(fragment);
  return n + 1;
}
export function record(rec, fragment, event, note, fn, keyMoment = false) {
  rec.step({ line: line(rec.code, fragment), event, note, keyMoment }, fn);
}
export function predict(code, options, index) {
  return {
    type: "predict_output",
    code,
    options,
    answer: { optionIndex: index },
    expectedOutput: options[index],
  };
}
export function bug(source, correct, wrong, other, expectedOutputAfterFix) {
  const n = line(source, correct);
  const options = [wrong, correct, other];
  return {
    type: "find_bug",
    code: source.replace(correct, wrong),
    options,
    fixOptions: options.map((label) => ({ label, replacement: label })),
    answer: { line: n, fixIndex: 1 },
    expectedOutputAfterFix,
  };
}
export function reconstruct(code, labels) {
  const items = labels.map((label, i) => ({ id: "p" + i, label }));
  return {
    type: "reconstruct",
    code,
    structure: "array",
    items: [...items].reverse(),
    slotLabels: labels.map((_, i) =>
      i === 0 ? "FIRST" : i === labels.length - 1 ? "LAST" : "",
    ),
    answer: { order: items.map((i) => i.id) },
  };
}
export function interview(code, suspectId, questions) {
  const claims = questions.map(([text, claimedValue, actual], i) => ({
    id: "q" + (i + 1),
    text,
    claimedValue: String(claimedValue),
    actual: String(actual),
  }));
  return {
    type: "interrogation",
    code,
    suspectId,
    intro: "The witness taps the figures in the ledger. Check each statement.",
    claims,
    answer: {
      verdicts: Object.fromEntries(
        claims.map((q) => [q.id, q.actual === q.claimedValue]),
      ),
    },
  };
}
export function file(
  order,
  title,
  topic,
  story,
  setting,
  tagline,
  people,
  reasoning,
  summary,
  replay,
  clues,
) {
  const rank = order === 8 ? "Inspector" : "Chief";
  const suspects = people.map(([name, role, statement], i) => ({
    id: "s" + (i + 1),
    name,
    role,
    statement,
    avatarSeed: name,
  }));
  const culprit = "s4";
  return {
    caseId: "case-" + String(order).padStart(3, "0"),
    order,
    title,
    topic,
    story,
    setting,
    tagline,
    suspects,
    difficulty: rank,
    unlockRank: rank,
    isPublished: true,
    contentVersion: 1,
    xpReward: order === 8 ? 1050 : order === 9 ? 450 : 500,
    actionPoints: clues.length,
    concept: { name: topic, summary },
    solution: { culprit, reasoning },
    replay,
    clues: clues.map(([title, question, hint, reveal, data], i) => {
      const diversion = i === 1,
        decisive = i >= 2;
      return {
        id: "c" + (i + 1),
        title,
        language: "java",
        question,
        cost: 1,
        hint,
        reveal,
        isRedHerring: diversion,
        isDecisive: decisive,
        supports: decisive ? [culprit] : [],
        clears: i === clues.length - 1 ? ["s1", "s2", "s3"] : [],
        unlocks:
          diversion || i === clues.length - 1
            ? []
            : ["c" + (i === 0 ? 3 : i + 2)],
        options: [],
        ...(data.type === "reconstruct" ? { prompt: question } : {}),
        ...data,
      };
    }),
  };
}
export const alibi = (code) => ({
  type: "alibi_check",
  code,
  answer: { suspectId: "s4" },
});
