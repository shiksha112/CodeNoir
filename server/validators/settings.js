import { z } from "zod";
export const settings = z.strictObject({
  fx: z.enum(["auto", "reduced", "full"]),
  codeFontSize: z.enum(["S", "M", "L"]),
  sound: z.strictObject({
    mute: z.boolean(),
    volume: z.number().min(0).max(1),
    ui: z.boolean(),
    effects: z.boolean(),
    ambience: z.boolean(),
  }),
});
