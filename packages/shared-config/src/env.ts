import "./load-env";

import { envSchema } from "./schema";

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  // Names and rules only: a value (even a wrong one) is never printed.
  const problems = parsedEnv.error.issues.map((issue) => {
    const name = issue.path.join(".") || "(environment)";
    const missing = issue.code === "invalid_type" && process.env[name] === undefined;

    return `  - ${name}: ${missing ? "is missing" : issue.message}`;
  });

  console.error(`Invalid environment variables:\n${problems.join("\n")}\nSee DEPLOY.md for what each one needs.`);
  process.exit(1);
}

export const env = parsedEnv.data;

/** CORS_ORIGINS as a list ("a, b" → ["a", "b"]), trailing slashes removed. */
export const corsOrigins: string[] = (env.CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter((origin) => origin.length > 0);
