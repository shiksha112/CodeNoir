import dotenv from "dotenv";
import { z } from "zod";
dotenv.config({ path: [".env", "../.env"], quiet: true });
export const schema = z.object({
  NODE_ENV: z
    .enum(["production", "development", "test"])
    .default("development"),
  DAILY_TZ: z
    .string()
    .refine((t) => {
      try {
        Intl.DateTimeFormat("en", { timeZone: t });
        return true;
      } catch {
        return false;
      }
    }, "Invalid time zone")
    .default("UTC"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  JWT_SECRET: z.string().min(32),
  CLIENT_URL: z
    .string()
    .url()
    .regex(/^https?:\/\/[^/]+$/),
  MONGO_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/.+/),
  SENTRY_DSN: z.union([z.literal(""), z.string().url()]).optional(),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success)
  throw Error(
    "Invalid environment variables: " +
      parsed.error.issues.map((i) => i.path.join(".")).join(", "),
  );
export default parsed.data;
