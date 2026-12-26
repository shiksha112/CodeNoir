import { z } from "zod";
const index = z.number().int().nonnegative();
export const empty = z.strictObject({});
export const accusation = z.strictObject({
  suspectId: z.string().min(1).max(100),
});
export const answers = {
  reconstruct: z.strictObject({ order: z.array(z.string()) }),
  interrogation: z.strictObject({
    verdicts: z.record(z.string(), z.boolean()),
  }),
  predict_output: z.strictObject({ optionIndex: index }),
  find_bug: z.strictObject({ line: index.positive(), fixIndex: index }),
  alibi_check: accusation,
};
