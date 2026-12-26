import { z } from "zod";
import ApiError from "../utils/ApiError.js";
import Attempt from "../models/Attempt.js";
export const blank = () => ({ rev: 0, nodes: [], links: [] });
const coord = z.number().min(0).max(3000);
const base = { id: z.uuid(), x: coord, y: coord };
const plain = (n) =>
  z
    .string()
    .max(n)
    .transform((s) => s.replace(/<[^>]*>/g, "").trim());
const schema = z.strictObject({
  rev: z.number().int().nonnegative(),
  nodes: z
    .array(
      z.discriminatedUnion("kind", [
        z.strictObject({
          ...base,
          kind: z.literal("note"),
          text: plain(140).pipe(z.string().min(1)),
        }),
        z.strictObject({
          ...base,
          kind: z.enum(["suspect", "finding"]),
          refId: z.string().min(1),
        }),
      ]),
    )
    .max(60),
  links: z
    .array(
      z.strictObject({
        id: z.string().trim().min(1).max(100),
        from: z.uuid(),
        to: z.uuid(),
        kind: z.enum(["suspects", "clears", "related"]),
        label: plain(40).optional(),
      }),
    )
    .max(120),
});
export function validateBoard(c, a, body) {
  const parsed = schema.safeParse(body);
  const invalid = () => {
    throw new ApiError(
      400,
      "Invalid board. Check pins, notes and connections.",
    );
  };
  if (!parsed.success) invalid();
  const b = parsed.data,
    ids = new Set(),
    refs = new Set(),
    edges = new Set(),
    links = new Set();
  for (const n of b.nodes) {
    if (ids.has(n.id)) invalid();
    ids.add(n.id);
    if (n.kind === "note") continue;
    const key = n.kind + ":" + n.refId;
    if (refs.has(key)) invalid();
    refs.add(key);
    if (
      n.kind === "suspect"
        ? !c.suspects.some((p) => p.id === n.refId)
        : !a.solvedClues.includes(n.refId) ||
          !c.clues.some((k) => k.id === n.refId)
    )
      invalid();
  }
  for (const l of b.links) {
    const key = [l.from, l.to, l.kind].join(":");
    if (
      !ids.has(l.from) ||
      !ids.has(l.to) ||
      l.from === l.to ||
      edges.has(key) ||
      links.has(l.id)
    )
      invalid();
    edges.add(key);
    links.add(l.id);
  }
  return b;
}
export async function saveBoard(c, a, body) {
  const { rev, nodes, links } = validateBoard(c, a, body);
  const filter = { _id: a._id, userId: a.userId, status: "in_progress" };
  const result = await Attempt.updateOne(
    { ...filter, "board.rev": rev },
    { $set: { board: { rev: rev + 1, nodes, links } }, $inc: { __v: 1 } },
  );
  if (result.modifiedCount) return { rev: rev + 1 };
  const current = await Attempt.findOne(filter, "board").lean();
  if (!current) throw new ApiError(409, "Investigation closed");
  throw Object.assign(new ApiError(409, "Board changed in another window"), {
    code: "rev_mismatch",
    board: current.board,
  });
}
export function review(c, board = blank()) {
  const culprit = c.solution.culprit,
    culpritNode =
      board.nodes.find((n) => n.kind === "suspect" && n.refId === culprit) ??
      null;
  const pins = new Map(board.nodes.map((n) => [n.id, n]));
  const decisiveLinks = [],
    redHerringLinks = [],
    seen = new Set();
  let clearedCulprit = false;
  for (const l of board.links) {
    let f = pins.get(l.from),
      s = pins.get(l.to);
    if (f?.kind === "suspect") [f, s] = [s, f];
    if (f?.kind !== "finding" || s?.kind !== "suspect") continue;
    const k = c.clues.find((k) => k.id === f.refId);
    if (!k) continue;
    if (l.kind === "suspects" && k.isRedHerring) redHerringLinks.push(l);
    if (s !== culpritNode) continue;
    if (l.kind === "clears") clearedCulprit = true;
    if (
      l.kind === "suspects" &&
      k.isDecisive &&
      k.supports.includes(culprit) &&
      !seen.has(k.id)
    ) {
      seen.add(k.id);
      decisiveLinks.push(l);
    }
  }
  const bonus = decisiveLinks.length >= 2 && !clearedCulprit ? 50 : 0;
  const summary = bonus
    ? "Two threads tied the culprit to the scene."
    : clearedCulprit
      ? "Your own evidence gave the culprit a way out."
      : redHerringLinks.length
        ? "A false lead slipped into the file."
        : decisiveLinks.length
          ? "One more thread could have sealed the case."
          : "The paper trail went cold.";
  return {
    culpritNode,
    decisiveLinks,
    redHerringLinks,
    clearedCulprit,
    bonus,
    summary,
  };
}
