import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getBySku, getById, parsePrecoToCents } from "@/lib/products";
import { getLiveState, updateLiveState, recordPresentation } from "@/lib/live";

export const dynamic = "force-dynamic";

// GET ?since=N — resposta leve quando nada mudou (usado pelo polling das telas)
export async function GET(request: Request) {
  try {
    await requireUser();
    const since = new URL(request.url).searchParams.get("since");
    if (since !== null) {
      const row = await queryOne<{ version: number }>(
        "SELECT version FROM live_state WHERE id = 1"
      );
      const version = row?.version ?? 0;
      if (version === Number(since)) return NextResponse.json({ changed: false, version });
      return NextResponse.json({ changed: true, state: await getLiveState() });
    }
    return NextResponse.json({ state: await getLiveState() });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

type Action =
  | { action: "show"; sku: string }
  | { action: "clear" }
  | { action: "next" }
  | { action: "prev" }
  | { action: "mode"; mode: "normal" | "promo" | "blackout" }
  | { action: "price_visible"; visible: boolean }
  | { action: "timer"; seconds: number | null }
  | { action: "price"; product_id: number; preco_live: string | number | null };

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json()) as Action;

    switch (body.action) {
      case "show": {
        const product = await getBySku(body.sku);
        if (!product) return NextResponse.json({ error: `SKU ${body.sku} não encontrado` }, { status: 404 });
        // Se o SKU está na fila, sincroniza o ponteiro
        const pos = await queryOne<{ before: number; c: number }>(
          `SELECT
             (SELECT COUNT(*)::int FROM queue WHERE position < (
                SELECT MIN(position) FROM queue WHERE product_id = $1)) AS before,
             (SELECT COUNT(*)::int FROM queue WHERE product_id = $1) AS c`,
          [product.id]
        );
        await recordPresentation(product.id, product.sku, user.username);
        const current = await getLiveState();
        return NextResponse.json({
          state: await updateLiveState({
            product_id: product.id,
            mode: "normal",
            queue_index: pos && pos.c > 0 ? pos.before : current.queue_index,
          }),
        });
      }
      case "clear":
        return NextResponse.json({
          state: await updateLiveState({ product_id: null, mode: "normal", timer_end: null }),
        });
      case "next":
      case "prev": {
        const queue = await query<{ product_id: number }>(
          "SELECT product_id FROM queue ORDER BY position"
        );
        if (queue.length === 0) return NextResponse.json({ error: "Fila vazia" }, { status: 400 });
        const current = (await getLiveState()).queue_index;
        const nextIndex =
          body.action === "next"
            ? Math.min(current + 1, queue.length - 1)
            : Math.max(current - 1, 0);
        if (nextIndex === current && body.action === "next" && current >= queue.length - 1) {
          return NextResponse.json({ error: "Fim da fila" }, { status: 400 });
        }
        const product = await getById(queue[nextIndex].product_id);
        if (!product) return NextResponse.json({ error: "Produto da fila não existe mais" }, { status: 404 });
        await recordPresentation(product.id, product.sku, user.username);
        return NextResponse.json({
          state: await updateLiveState({ product_id: product.id, mode: "normal", queue_index: nextIndex }),
        });
      }
      case "mode":
        return NextResponse.json({ state: await updateLiveState({ mode: body.mode }) });
      case "price_visible":
        return NextResponse.json({
          state: await updateLiveState({ price_visible: body.visible ? 1 : 0 }),
        });
      case "timer": {
        const timerEnd =
          body.seconds === null ? null : new Date(Date.now() + body.seconds * 1000).toISOString();
        return NextResponse.json({ state: await updateLiveState({ timer_end: timerEnd }) });
      }
      case "price": {
        const cents = body.preco_live === null ? null : parsePrecoToCents(body.preco_live);
        await query("UPDATE products SET preco_live = $1, updated_at = now() WHERE id = $2", [
          cents,
          body.product_id,
        ]);
        // força as telas a recarregarem o produto
        return NextResponse.json({ state: await updateLiveState({}) });
      }
      default:
        return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
