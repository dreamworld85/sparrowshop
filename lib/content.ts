import { createHash, randomBytes } from "crypto";
import { normalizeContent, normalizeInventory, type Inventory, type StoreContent } from "@/data/products";
import type { Customer, Order } from "@/data/orders";
import { fileStorage } from "@/lib/storage/files";
import { mysqlStorage } from "@/lib/storage/mysql";
import type { MediaFile, Storage, Table, Tx } from "@/lib/storage/types";

export type { Tx } from "@/lib/storage/types";

/**
 * All reading and writing of shop data goes through this file.
 *
 *   DATABASE_URL set (e.g. mysql://root:@localhost:3306/aura_store)  → MySQL
 *   DATABASE_URL not set                                             → JSON files in content/ + uploads/
 */
const storage: Storage = process.env.DATABASE_URL ? mysqlStorage : fileStorage;
export const storageName = storage.name;

/* ---------- catalogue ---------- */
export async function readContent(): Promise<StoreContent> {
  return normalizeContent(await storage.readContentRaw());
}

export async function writeContent(next: unknown): Promise<StoreContent> {
  const clean = normalizeContent(next);
  await storage.writeContentRaw(clean);
  return clean;
}

/** Short fingerprint of the saved catalogue as stored: changes whenever anything in it changes */
const fingerprint = (raw: unknown) => createHash("sha1").update(JSON.stringify(raw ?? null)).digest("hex").slice(0, 16);
export async function readContentRev(): Promise<string> {
  return fingerprint(await storage.readContentRaw());
}

let contentLock: Promise<unknown> = Promise.resolve();

/**
 * Saves only if the catalogue is still the version the admin page started from (`rev`), so an
 * older admin tab can never overwrite newer changes. Saves run one at a time.
 */
export function writeContentIf(next: unknown, rev: string): Promise<{ ok: true; content: StoreContent; rev: string } | { ok: false }> {
  const run = contentLock.then(async () => {
    if ((await readContentRev()) !== rev) return { ok: false as const };
    const content = await writeContent(next);
    return { ok: true as const, content, rev: await readContentRev() };
  });
  contentLock = run.catch(() => undefined);
  return run;
}

/* ---------- marketplace sellers ---------- */
export const readSellers = () => storage.readSellers();
export const readListings = () => storage.readListings();

/* ---------- stock, orders, customers ---------- */
export async function readInventory(): Promise<Inventory> {
  return normalizeInventory(await storage.readInventoryRaw());
}
export const readOrders = (): Promise<Order[]> => storage.readOrders();
export const readCustomers = (): Promise<Customer[]> => storage.readCustomers();

/**
 * Run a change inside the write lock. Loads the named tables, lets fn change
 * them in place, then saves what changed. Never call tx() or sessionSecret()
 * from inside fn (it would wait on itself).
 */
export function tx<T>(fn: (db: Tx) => T | Promise<T>, touch: Table[]): Promise<T> {
  return storage.tx(fn, touch);
}

/* ---------- uploaded photos ---------- */
export const saveMedia = (name: string, mime: string, data: Buffer) => storage.saveMedia(name, mime, data);
export const readMedia = (name: string): Promise<MediaFile | null> => storage.readMedia(name);
export const deleteMedia = (name: string) => storage.deleteMedia(name);

/* ---------- keys saved from Admin → Settings ---------- */
export const getStoredSecret = (name: string) => storage.getSecret(name);
export const setStoredSecret = (name: string, value: string | null) => storage.setSecret(name, value);

/* ---------- a random secret, used when SESSION_SECRET isn't set ---------- */
let cachedSecret: string | null = null;
export async function sessionSecret(): Promise<string> {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (cachedSecret) return cachedSecret;
  cachedSecret = (await storage.getSecret("session")) ?? (await storage.setSecretOnce("session", randomBytes(32).toString("hex")));
  return cachedSecret;
}
