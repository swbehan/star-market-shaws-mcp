import { z } from "zod";

const StoreAddressSchema = z.object({ storeCity: z.string().min(1) });

/** The town of the account's store, from the site's own saved store details. Street and ZIP are not read. */
export function storeLocation(storage: Pick<Storage, "getItem">): { town: string } | null {
  try {
    const parsed = StoreAddressSchema.safeParse(
      JSON.parse(storage.getItem("abStoreAddress") ?? "null"),
    );
    return parsed.success ? { town: parsed.data.storeCity } : null;
  } catch {
    return null;
  }
}
