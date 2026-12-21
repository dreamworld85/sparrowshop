import { readContent, tx } from "@/lib/content";
import { invoiceDue, issueInvoice } from "@/data/gst";
import type { Order } from "@/data/orders";

/**
 * Gives the order its GST invoice number if it is due (confirmed, or paid online)
 * and doesn't have one yet. Numbers are handed out inside one storage transaction,
 * so two orders can never get the same number. Returns the order as saved.
 */
export async function ensureInvoice(orderId: string): Promise<Order | null> {
  const { seller } = await readContent();
  return tx((db) => {
    const o = db.orders.find((x) => x.id === orderId);
    if (!o) return null;
    if (invoiceDue(o)) issueInvoice(o, db.orders, seller);
    return o;
  }, ["orders"]);
}

/** Same as ensureInvoice for many orders at once (bulk invoice download) */
export async function ensureInvoices(ids: string[]): Promise<Order[]> {
  const { seller } = await readContent();
  const want = new Set(ids);
  return tx((db) => {
    // oldest first, so numbers follow the order dates
    const list = db.orders.filter((o) => want.has(o.id)).sort((a, b) => a.createdAt - b.createdAt);
    for (const o of list) if (invoiceDue(o)) issueInvoice(o, db.orders, seller);
    return ids.map((id) => list.find((o) => o.id === id)).filter((o): o is Order => !!o);
  }, ["orders"]);
}
