import type { Customer, Order } from "@/data/orders";
import type { Listing, Seller } from "@/data/sellers";

/** Raw read/write access, only valid inside tx(). Change the arrays/objects in place. */
export interface Tx {
  inventory: Record<string, number>;
  orders: Order[];
  customers: Customer[];
  sellers: Seller[];
  listings: Listing[];
}

export type Table = "inventory" | "orders" | "customers" | "sellers" | "listings";

export interface MediaFile {
  mime: string;
  data: Buffer;
}

/** What every storage engine (files, MySQL…) must provide. */
export interface Storage {
  name: "files" | "mysql";
  readContentRaw(): Promise<unknown>;
  writeContentRaw(clean: unknown): Promise<void>;
  readInventoryRaw(): Promise<unknown>;
  readOrders(): Promise<Order[]>;
  readCustomers(): Promise<Customer[]>;
  readSellers(): Promise<Seller[]>;
  readListings(): Promise<Listing[]>;
  /** Load the tables named in `touch`, let fn change them, save what changed — one writer at a time. */
  tx<T>(fn: (db: Tx) => T | Promise<T>, touch: Table[]): Promise<T>;
  getSecret(name: string): Promise<string | null>;
  /** Store the value only if none exists yet; returns the value that is stored. */
  setSecretOnce(name: string, value: string): Promise<string>;
  /** Store or replace a value; null removes it. */
  setSecret(name: string, value: string | null): Promise<void>;
  saveMedia(name: string, mime: string, data: Buffer): Promise<void>;
  readMedia(name: string): Promise<MediaFile | null>;
  deleteMedia(name: string): Promise<void>;
}
