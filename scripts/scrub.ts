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
    "memberId",
    "hhid",
    "userId",
    "visitorId",
    "zipCode",
    "requestedZipcode",
    "deliveryZipCode",
  ].map((key) => key.toLowerCase()),
);

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function scrubString(text: string, literals: readonly string[]): string {
  const masked = text.replace(EMAIL, "<email>").replace(UUID, "<uuid>");
  return literals.reduce((acc, literal) => acc.split(literal).join("<redacted>"), masked);
}

/**
 * Returns a deep copy of `value` with emails, UUIDs, values under personal-data keys,
 * and any of `literals` (for example the recorder's own ZIP code) replaced.
 */
export function scrub(value: unknown, literals: readonly string[] = []): unknown {
  if (typeof value === "string") return scrubString(value, literals);
  if (Array.isArray(value)) return value.map((item) => scrub(item, literals));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [
      key,
      SENSITIVE_KEYS.has(key.toLowerCase()) ? "<redacted>" : scrub(inner, literals),
    ]),
  );
}

async function main(inputPath: string, outputPath: string, literals: string[]): Promise<void> {
  const raw: unknown = JSON.parse(await readFile(inputPath, "utf8"));
  await writeFile(outputPath, `${JSON.stringify(scrub(raw, literals), null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [inputPath, outputPath, ...literals] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.error("Usage: npx tsx scripts/scrub.ts <in.json> <out.json> [extra values to hide...]");
    process.exit(1);
  }
  await main(inputPath, outputPath, literals);
}
