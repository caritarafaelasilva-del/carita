import { query, queryOne } from "./db";
import { getById, type Product } from "./products";

export type LiveState = {
  version: number;
  product_id: number | null;
  mode: "normal" | "promo" | "blackout";
  price_visible: number;
  timer_end: string | null;
  queue_index: number;
};

export type LivePayload = LiveState & { product: Product | null };

const STATE_COLS = "version, product_id, mode, price_visible, timer_end, queue_index";

export async function getLiveState(): Promise<LivePayload> {
  const state = (await queryOne<LiveState>(
    `SELECT ${STATE_COLS} FROM live_state WHERE id = 1`
  ))!;
  return { ...state, product: state.product_id ? await getById(state.product_id) : null };
}

export async function updateLiveState(patch: Partial<LiveState>): Promise<LivePayload> {
  const current = (await queryOne<LiveState>(
    `SELECT ${STATE_COLS} FROM live_state WHERE id = 1`
  ))!;
  const next = { ...current, ...patch };
  await query(
    `UPDATE live_state SET version = version + 1, product_id = $1, mode = $2,
     price_visible = $3, timer_end = $4, queue_index = $5, updated_at = now()
     WHERE id = 1`,
    [next.product_id, next.mode, next.price_visible, next.timer_end, next.queue_index]
  );
  return getLiveState();
}

export async function recordPresentation(productId: number, sku: string, user: string | null) {
  await query("INSERT INTO presentations (product_id, sku, shown_by) VALUES ($1,$2,$3)", [
    productId,
    sku,
    user,
  ]);
}
