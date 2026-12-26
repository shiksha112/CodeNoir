import { answers } from "../validators/game.js";
import ApiError from "../utils/ApiError.js";
export function suspect(c, id) {
  const person = c.suspects.find((p) => p.id === id);
  if (!person) throw new ApiError(400, "Unknown suspect");
  return person;
}
export function correct(c, k, body) {
  const parsed = answers[k.type]?.safeParse(body);
  if (!parsed?.success) throw new ApiError(400, "Invalid answer format");
  if (k.type === "reconstruct" || k.type === "interrogation") {
    const order = k.type === "reconstruct";
    const ids = (order ? k.items : k.claims).map((i) => i.id);
    const supplied = order
      ? parsed.data.order
      : Object.keys(parsed.data.verdicts);
    if (
      supplied.length !== ids.length ||
      new Set(supplied).size !== ids.length ||
      !ids.every((id) => supplied.includes(id))
    )
      throw new ApiError(400, "Answer must include each ID once");
    return order
      ? supplied.every((id, i) => id === k.answer.order[i])
      : ids.every((id) => parsed.data.verdicts[id] === k.answer.verdicts[id]);
  }
  const { line, optionIndex, fixIndex, suspectId } = parsed.data;
  if (suspectId) suspect(c, suspectId);
  if (
    line > k.code.split("\n").length ||
    (optionIndex ?? fixIndex) >= k.options.length
  )
    throw new ApiError(400, "Choice out of range");
  return Object.entries(parsed.data).every(
    ([key, value]) => value === k.answer[key],
  );
}
