import { existsSync, promises as fs } from "fs";
import path from "path";
import type { Customer, Order } from "@/data/orders";
import type { Listing, Seller } from "@/data/sellers";
import type { Storage, Tx } from "@/lib/storage/types";

/**
 * File storage: JSON files in content/ and photos in uploads/.
 * Used when DATABASE_URL is not set. Fine for trying the shop on your computer.
 */
export const CONTENT_DIR = path.join(process.cwd(), "content");
export const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const file = (name: string) => path.join(CONTENT_DIR, name);

/**
 * Trying the shop on your computer with a copy of the live data: if
 * content/store.local.json or content/inventory.local.json exists, it is used
 * instead of the demo file (and never committed, see .gitignore).
 */
const own = (name: "store.json" | "inventory.json") => {
  const local = name.replace(".json", ".local.json");
  return existsSync(file(local)) ? local : name;
};

const MIME_BY_EXT: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif" };

/* one writer at a time (prevents two orders racing on stock) */
let chain: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file(name), "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
}

async function writeJson(name: string, data: unknown, backup = false) {
  await fs.mkdir(CONTENT_DIR, { recursive: true });
  const target = file(name);
  if (backup) await fs.copyFile(target, file(name.replace(".json", ".backup.json"))).catch(() => undefined);
  const body = JSON.stringify(data, null, 2);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, body, "utf8");
  try {
    await fs.rename(tmp, target);
  } catch {
    // Windows can refuse to replace a file another program has open — write directly instead
    await fs.writeFile(target, body, "utf8");
    await fs.rm(tmp, { force: true });
  }
}

export const fileStorage: Storage = {
  name: "files",
  readContentRaw: () => readJson<unknown>(own("store.json"), {}),
  writeContentRaw: (clean) => locked(() => writeJson(own("store.json"), clean, true)),
  readInventoryRaw: () => readJson<unknown>(own("inventory.json"), {}),
  readOrders: () => readJson<Order[]>("orders.json", []),
  readCustomers: () => readJson<Customer[]>("customers.json", []),
  readSellers: () => readJson<Seller[]>("sellers.json", []),
  readListings: () => readJson<Listing[]>("listings.json", []),

  tx(fn, touch) {
    return locked(async () => {
      const db: Tx = {
        inventory: touch.includes("inventory") ? await readJson<Record<string, number>>(own("inventory.json"), {}) : {},
        orders: touch.includes("orders") ? await readJson<Order[]>("orders.json", []) : [],
        customers: touch.includes("customers") ? await readJson<Customer[]>("customers.json", []) : [],
        sellers: touch.includes("sellers") ? await readJson<Seller[]>("sellers.json", []) : [],
        listings: touch.includes("listings") ? await readJson<Listing[]>("listings.json", []) : [],
      };
      const result = await fn(db);
      if (touch.includes("inventory")) await writeJson(own("inventory.json"), db.inventory);
      if (touch.includes("orders")) await writeJson("orders.json", db.orders);
      if (touch.includes("customers")) await writeJson("customers.json", db.customers);
      if (touch.includes("sellers")) await writeJson("sellers.json", db.sellers);
      if (touch.includes("listings")) await writeJson("listings.json", db.listings);
      return result;
    });
  },

  async getSecret(name) {
    try {
      return (await fs.readFile(file(name === "session" ? ".secret" : `.${name}.secret`), "utf8")).trim() || null;
    } catch {
      return null;
    }
  },
  setSecretOnce(name, value) {
    return locked(async () => {
      const existing = await fileStorage.getSecret(name);
      if (existing) return existing;
      await fs.mkdir(CONTENT_DIR, { recursive: true });
      await fs.writeFile(file(name === "session" ? ".secret" : `.${name}.secret`), value, "utf8");
      return value;
    });
  },

  setSecret(name, value) {
    return locked(async () => {
      const f = file(name === "session" ? ".secret" : `.${name}.secret`);
      if (value === null) await fs.rm(f, { force: true });
      else {
        await fs.mkdir(CONTENT_DIR, { recursive: true });
        await fs.writeFile(f, value, "utf8");
      }
    });
  },

  async saveMedia(name, _mime, data) {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), data);
  },
  async readMedia(name) {
    try {
      const data = await fs.readFile(path.join(UPLOAD_DIR, name));
      return { data, mime: MIME_BY_EXT[name.split(".").pop() ?? ""] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  },
  async deleteMedia(name) {
    await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
  },
};
