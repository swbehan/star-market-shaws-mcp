import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SENSITIVE_KEYS = new Set(
  [
    "email",
    "firstName",
    "lastName",
    "phone",
    "address",
    "addressLine1",
    "street",
    "zip",
    "postalCode",
    "customerId",
    "householdId",
    "clubCard",
    "loyaltyNumber",
    "token",
    "accessToken",
    "refreshToken",
    "authorization",
    "cookie",
    "uuid",
  ].map((key) => key.toLowerCase()),
);

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Returns a deep copy of `value` with emails and values under personal-data keys replaced. */
export function scrub(value: unknown): unknown {
  if (typeof value === "string") return value.replace(EMAIL, "<email>");
  if (Array.isArray(value)) return value.map(scrub);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [
      key,
      SENSITIVE_KEYS.has(key.toLowerCase()) ? "<redacted>" : scrub(inner),
    ]),
  );
}

async function main(inputPath: string, outputPath: string): Promise<void> {
  const raw: unknown = JSON.parse(await readFile(inputPath, "utf8"));
  await writeFile(outputPath, `${JSON.stringify(scrub(raw), null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.error("Usage: npx tsx scripts/scrub.ts <in.json> <out.json>");
    process.exit(1);
  }
  await main(inputPath, outputPath);
}
