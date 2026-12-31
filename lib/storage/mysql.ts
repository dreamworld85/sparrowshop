import { promises as fs } from "fs";
import path from "path";
import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";
import type { Customer, Order } from "@/data/orders";
import type { Listing, Seller } from "@/data/sellers";
import { CONTENT_DIR, UPLOAD_DIR, readJson } from "@/lib/storage/files";
import type { Storage, Table, Tx } from "@/lib/storage/types";

/**
 * MySQL / MariaDB storage. Turned on by DATABASE_URL in .env.local, e.g.
 *   DATABASE_URL=mysql://root:@localhost:3306/aura_store
 *
 * On first use it creates the database and tables, then copies in whatever
 * is already in content/*.json and uploads/ — so nothing is lost when you switch.
 */

const LOCK = "aura_store_write";
const DDL = [
  `CREATE TABLE IF NOT EXISTS store_content (
     id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
     data LONGTEXT NOT NULL,
     updated_at BIGINT NOT NULL
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS inventory (
     stock_key VARCHAR(160) NOT NULL PRIMARY KEY,
     qty INT NOT NULL DEFAULT 0
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS orders (
     id VARCHAR(40) NOT NULL PRIMARY KEY,
     created_at BIGINT NOT NULL,
     status VARCHAR(30) NOT NULL,
     phone VARCHAR(20) NOT NULL DEFAULT '',
     customer_id VARCHAR(40) NULL,
     total DECIMAL(12,2) NOT NULL DEFAULT 0,
     data LONGTEXT NOT NULL,
     KEY idx_orders_created (created_at),
     KEY idx_orders_status (status),
     KEY idx_orders_customer (customer_id)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS customers (
     id VARCHAR(40) NOT NULL PRIMARY KEY,
     email VARCHAR(160) NOT NULL,
     created_at BIGINT NOT NULL,
     data LONGTEXT NOT NULL,
     UNIQUE KEY uq_customers_email (email)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS media (
     name VARCHAR(120) NOT NULL PRIMARY KEY,
     mime VARCHAR(40) NOT NULL,
     data LONGBLOB NOT NULL,
     created_at BIGINT NOT NULL
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS sellers (
     id VARCHAR(40) NOT NULL PRIMARY KEY,
     email VARCHAR(160) NOT NULL,
     status VARCHAR(20) NOT NULL,
     created_at BIGINT NOT NULL,
     data LONGTEXT NOT NULL,
     UNIQUE KEY uq_sellers_email (email)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS listings (
     id VARCHAR(40) NOT NULL PRIMARY KEY,
     seller_id VARCHAR(40) NOT NULL,
     status VARCHAR(20) NOT NULL,
     updated_at BIGINT NOT NULL,
     data LONGTEXT NOT NULL,
     KEY idx_listings_seller (seller_id),
     KEY idx_listings_status (status)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS app_secrets (
     name VARCHAR(40) NOT NULL PRIMARY KEY,
     value VARCHAR(255) NOT NULL
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

function parseUrl(raw: string) {
  const u = new URL(raw);
  if (u.protocol !== "mysql:" && u.protocol !== "mariadb:") throw new Error("DATABASE_URL must start with mysql://");
  const database = decodeURIComponent(u.pathname.replace(/^\//, "")) || "aura_store";
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error("Database name may only use letters, numbers and _");
  return {
    host: u.hostname || "localhost",
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username || "root"),
    password: decodeURIComponent(u.password || ""),
    database,
  };
}

/* Keep one pool per server process (Next.js dev reloads modules often). */
const g = globalThis as unknown as { __auraPool?: Promise<Pool> };

async function createPool(): Promise<Pool> {
  const cfg = parseUrl(process.env.DATABASE_URL!);
  // 1) make sure the database exists
  const admin = await mysql.createConnection({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password });
  try {
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } catch (e) {
    // Shared hosts (Hostinger, cPanel) create the database in their panel and don't let
    // the user run CREATE DATABASE. That's fine as long as it already exists.
    const code = (e as { code?: string }).code;
    if (code !== "ER_DBACCESS_DENIED_ERROR" && code !== "ER_ACCESS_DENIED_ERROR" && code !== "ER_SPECIFIC_ACCESS_DENIED_ERROR") throw e;
  } finally {
    await admin.end();
  }
  // 2) the pool everything else uses
  const pool = mysql.createPool({ ...cfg, connectionLimit: 8, charset: "utf8mb4", supportBigNumbers: true, bigNumberStrings: false });
  for (const sql of DDL) await pool.query(sql);
  await importFromFilesIfEmpty(pool);
  return pool;
}

export function getPool(): Promise<Pool> {
  if (!g.__auraPool) {
    g.__auraPool = createPool().catch((e) => {
      g.__auraPool = undefined; // try again on the next request
      console.error(
        "\n[database] Couldn't connect to MySQL. Check that MySQL is running and DATABASE_URL in .env.local is right.\n",
        e instanceof Error ? e.message : e
      );
      throw e;
    });
  }
  return g.__auraPool;
}

/* ------------------------------------------------------------------ */
/* Rows <-> objects                                                    */
/* ------------------------------------------------------------------ */

const orderRow = (o: Order) => [o.id, o.createdAt, o.status, o.customer?.phone ?? "", o.customerId ?? null, o.total, JSON.stringify(o)];
// the email column is unique, so accounts made with a mobile number or Facebook (no email) use their id there
const customerRow = (c: Customer) => [c.id, c.email || `id:${c.id}`, c.createdAt, JSON.stringify(c)];

const sellerRow = (x: Seller) => [x.id, x.email, x.status, x.createdAt, JSON.stringify(x)];
const listingRow = (x: Listing) => [x.id, x.sellerId, x.status, x.updatedAt, JSON.stringify(x)];

async function loadSellers(q: Pool | PoolConnection): Promise<Seller[]> {
  const [rows] = await q.query<RowDataPacket[]>("SELECT data FROM sellers ORDER BY created_at ASC");
  return rows.map((r) => JSON.parse(String(r.data)) as Seller);
}
async function loadListings(q: Pool | PoolConnection): Promise<Listing[]> {
  const [rows] = await q.query<RowDataPacket[]>("SELECT data FROM listings ORDER BY updated_at DESC");
  return rows.map((r) => JSON.parse(String(r.data)) as Listing);
}
async function upsertSellers(c: PoolConnection, list: Seller[]) {
  if (!list.length) return;
  await c.query(
    "INSERT INTO sellers (id, email, status, created_at, data) VALUES ? " +
      "ON DUPLICATE KEY UPDATE email = VALUES(email), status = VALUES(status), created_at = VALUES(created_at), data = VALUES(data)",
    [list.map(sellerRow)]
  );
}
async function upsertListings(c: PoolConnection, list: Listing[]) {
  if (!list.length) return;
  await c.query(
    "INSERT INTO listings (id, seller_id, status, updated_at, data) VALUES ? " +
      "ON DUPLICATE KEY UPDATE seller_id = VALUES(seller_id), status = VALUES(status), updated_at = VALUES(updated_at), data = VALUES(data)",
    [list.map(listingRow)]
  );
}

async function loadInventory(q: Pool | PoolConnection) {
  const [rows] = await q.query<RowDataPacket[]>("SELECT stock_key, qty FROM inventory");
  return Object.fromEntries(rows.map((r) => [String(r.stock_key), Number(r.qty)]));
}
async function loadOrders(q: Pool | PoolConnection): Promise<Order[]> {
  const [rows] = await q.query<RowDataPacket[]>("SELECT data FROM orders ORDER BY created_at DESC");
  return rows.map((r) => JSON.parse(String(r.data)) as Order);
}
async function loadCustomers(q: Pool | PoolConnection): Promise<Customer[]> {
  const [rows] = await q.query<RowDataPacket[]>("SELECT data FROM customers ORDER BY created_at ASC");
  return rows.map((r) => JSON.parse(String(r.data)) as Customer);
}

async function upsertOrders(c: PoolConnection, list: Order[]) {
  if (!list.length) return;
  await c.query(
    "INSERT INTO orders (id, created_at, status, phone, customer_id, total, data) VALUES ? " +
      "ON DUPLICATE KEY UPDATE created_at = VALUES(created_at), status = VALUES(status), phone = VALUES(phone), " +
      "customer_id = VALUES(customer_id), total = VALUES(total), data = VALUES(data)",
    [list.map(orderRow)]
  );
}
async function upsertCustomers(c: PoolConnection, list: Customer[]) {
  if (!list.length) return;
  await c.query(
    "INSERT INTO customers (id, email, created_at, data) VALUES ? " +
      "ON DUPLICATE KEY UPDATE email = VALUES(email), created_at = VALUES(created_at), data = VALUES(data)",
    [list.map(customerRow)]
  );
}
async function upsertInventory(c: PoolConnection, entries: [string, number][]) {
  if (!entries.length) return;
  await c.query("INSERT INTO inventory (stock_key, qty) VALUES ? ON DUPLICATE KEY UPDATE qty = VALUES(qty)", [entries]);
}

/** Works out what changed between two versions of a list keyed by id. */
export function diffById<T extends { id: string }>(before: T[], after: T[]) {
  const old = new Map(before.map((x) => [x.id, JSON.stringify(x)]));
  const changed = after.filter((x) => old.get(x.id) !== JSON.stringify(x));
  const keep = new Set(after.map((x) => x.id));
  const removed = before.filter((x) => !keep.has(x.id)).map((x) => x.id);
  return { changed, removed };
}

export function diffInventory(before: Record<string, number>, after: Record<string, number>) {
  const changed = Object.entries(after)
    .filter(([k, v]) => before[k] !== v)
    .map(([k, v]) => [k, Math.round(Number(v) || 0)] as [string, number]);
  const removed = Object.keys(before).filter((k) => !(k in after));
  return { changed, removed };
}

/* ------------------------------------------------------------------ */
/* First run: copy existing JSON files + uploads into MySQL            */
/* ------------------------------------------------------------------ */

async function importFromFilesIfEmpty(pool: Pool) {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM store_content");
  if (Number(rows[0].n) > 0) return;
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const content = await readJson<unknown>("store.json", null);
    if (content) await c.query("INSERT INTO store_content (id, data, updated_at) VALUES (1, ?, ?)", [JSON.stringify(content), Date.now()]);
    const inv = await readJson<Record<string, number>>("inventory.json", {});
    await upsertInventory(c, Object.entries(inv).map(([k, v]) => [k, Math.round(Number(v) || 0)]));
    const orders = await readJson<Order[]>("orders.json", []);
    for (let i = 0; i < orders.length; i += 200) await upsertOrders(c, orders.slice(i, i + 200));
    const customers = await readJson<Customer[]>("customers.json", []);
    await upsertCustomers(c, customers);
    try {
      const secret = (await fs.readFile(path.join(CONTENT_DIR, ".secret"), "utf8")).trim();
      if (secret) await c.query("INSERT IGNORE INTO app_secrets (name, value) VALUES ('session', ?)", [secret]);
    } catch {
      /* no secret yet */
    }
    let photos = 0;
    try {
      const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif" };
      for (const name of await fs.readdir(UPLOAD_DIR)) {
        const mime = MIME[name.split(".").pop()?.toLowerCase() ?? ""];
        if (!mime) continue;
        const data = await fs.readFile(path.join(UPLOAD_DIR, name));
        await c.query("INSERT IGNORE INTO media (name, mime, data, created_at) VALUES (?, ?, ?, ?)", [name, mime, data, Date.now()]);
        photos++;
      }
    } catch {
      /* no uploads folder */
    }
    await c.commit();
    console.log(
      `[database] First run: copied ${content ? "the catalogue" : "no catalogue"}, ${Object.keys(inv).length} stock rows, ` +
        `${orders.length} orders, ${customers.length} customers and ${photos} photos into MySQL.`
    );
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

/* ------------------------------------------------------------------ */
/* The storage engine                                                  */
/* ------------------------------------------------------------------ */

export const mysqlStorage: Storage = {
  name: "mysql",

  async readContentRaw() {
    const pool = await getPool();
    const [rows] = await pool.query<RowDataPacket[]>("SELECT data FROM store_content WHERE id = 1");
    return rows.length ? JSON.parse(String(rows[0].data)) : {};
  },

  async writeContentRaw(clean) {
    const pool = await getPool();
    const c = await pool.getConnection();
    try {
      await c.beginTransaction();
      // keep the previous version as row 2, just in case
      const [prev] = await c.query<RowDataPacket[]>("SELECT data, updated_at FROM store_content WHERE id = 1");
      if (prev.length)
        await c.query(
          "INSERT INTO store_content (id, data, updated_at) VALUES (2, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at)",
          [prev[0].data, prev[0].updated_at]
        );
      await c.query(
        "INSERT INTO store_content (id, data, updated_at) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at)",
        [JSON.stringify(clean), Date.now()]
      );
      await c.commit();
    } catch (e) {
      await c.rollback();
      throw e;
    } finally {
      c.release();
    }
  },

  async readInventoryRaw() {
    return loadInventory(await getPool());
  },
  async readOrders() {
    return loadOrders(await getPool());
  },
  async readCustomers() {
    return loadCustomers(await getPool());
  },
  async readSellers() {
    return loadSellers(await getPool());
  },
  async readListings() {
    return loadListings(await getPool());
  },

  async tx<T>(fn: (db: Tx) => T | Promise<T>, touch: Table[]): Promise<T> {
    const pool = await getPool();
    const c = await pool.getConnection();
    let gotLock = false;
    try {
      // one writer at a time across every server process (like the file version)
      const [l] = await c.query<RowDataPacket[]>("SELECT GET_LOCK(?, 20) AS ok", [LOCK]);
      if (Number(l[0].ok) !== 1) throw new Error("The store is busy. Please try again.");
      gotLock = true;
      await c.beginTransaction();
      const db: Tx = {
        inventory: touch.includes("inventory") ? await loadInventory(c) : {},
        orders: touch.includes("orders") ? await loadOrders(c) : [],
        customers: touch.includes("customers") ? await loadCustomers(c) : [],
        sellers: touch.includes("sellers") ? await loadSellers(c) : [],
        listings: touch.includes("listings") ? await loadListings(c) : [],
      };
      const before = {
        inventory: { ...db.inventory },
        orders: db.orders.map((o) => JSON.parse(JSON.stringify(o)) as Order),
        customers: db.customers.map((x) => JSON.parse(JSON.stringify(x)) as Customer),
        sellers: db.sellers.map((x) => JSON.parse(JSON.stringify(x)) as Seller),
        listings: db.listings.map((x) => JSON.parse(JSON.stringify(x)) as Listing),
      };
      const result = await fn(db);

      if (touch.includes("inventory")) {
        const d = diffInventory(before.inventory, db.inventory);
        await upsertInventory(c, d.changed);
        if (d.removed.length) await c.query("DELETE FROM inventory WHERE stock_key IN (?)", [d.removed]);
      }
      if (touch.includes("orders")) {
        const d = diffById(before.orders, db.orders);
        for (let i = 0; i < d.changed.length; i += 200) await upsertOrders(c, d.changed.slice(i, i + 200));
        if (d.removed.length) await c.query("DELETE FROM orders WHERE id IN (?)", [d.removed]);
      }
      if (touch.includes("customers")) {
        const d = diffById(before.customers, db.customers);
        await upsertCustomers(c, d.changed);
        if (d.removed.length) await c.query("DELETE FROM customers WHERE id IN (?)", [d.removed]);
      }
      if (touch.includes("sellers")) {
        const d = diffById(before.sellers, db.sellers);
        await upsertSellers(c, d.changed);
        if (d.removed.length) await c.query("DELETE FROM sellers WHERE id IN (?)", [d.removed]);
      }
      if (touch.includes("listings")) {
        const d = diffById(before.listings, db.listings);
        for (let i = 0; i < d.changed.length; i += 100) await upsertListings(c, d.changed.slice(i, i + 100));
        if (d.removed.length) await c.query("DELETE FROM listings WHERE id IN (?)", [d.removed]);
      }
      await c.commit();
      return result;
    } catch (e) {
      await c.rollback().catch(() => undefined);
      throw e;
    } finally {
      if (gotLock) await c.query("DO RELEASE_LOCK(?)", [LOCK]).catch(() => undefined);
      c.release();
    }
  },

  async getSecret(name) {
    const pool = await getPool();
    const [rows] = await pool.query<RowDataPacket[]>("SELECT value FROM app_secrets WHERE name = ?", [name]);
    return rows.length ? String(rows[0].value) : null;
  },
  async setSecretOnce(name, value) {
    const pool = await getPool();
    await pool.query("INSERT IGNORE INTO app_secrets (name, value) VALUES (?, ?)", [name, value]);
    return (await mysqlStorage.getSecret(name)) ?? value;
  },

  async setSecret(name, value) {
    const pool = await getPool();
    if (value === null) await pool.query("DELETE FROM app_secrets WHERE name = ?", [name]);
    else await pool.query("REPLACE INTO app_secrets (name, value) VALUES (?, ?)", [name, value]);
  },

  async saveMedia(name, mime, data) {
    const pool = await getPool();
    await pool.query("REPLACE INTO media (name, mime, data, created_at) VALUES (?, ?, ?, ?)", [name, mime, data, Date.now()]);
  },
  async readMedia(name) {
    const pool = await getPool();
    const [rows] = await pool.query<RowDataPacket[]>("SELECT mime, data FROM media WHERE name = ?", [name]);
    return rows.length ? { mime: String(rows[0].mime), data: rows[0].data as Buffer } : null;
  },
  async deleteMedia(name) {
    const pool = await getPool();
    await pool.query("DELETE FROM media WHERE name = ?", [name]);
  },
};
