import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getBySku, getById } from "@/lib/products";
import { updateLiveState } from "@/lib/live";

function listQueue() {
  return query(
    `SELECT q.id AS queue_id, q.position, p.id, p.sku, p.codigo, p.nome, p.categoria,
            p.preco_normal, p.preco_live, p.estoque, p.foto_principal
     FROM queue q JOIN products p ON p.id = q.product_id
     ORDER BY q.position`
  );
}

export async function GET() {
  try {
    await requireUser();
    const state = await queryOne<{ queue_index: number }>(
      "SELECT queue_index FROM live_state WHERE id = 1"
    );
    return NextResponse.json({ queue: await listQueue(), queue_index: state?.queue_index ?? -1 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

// Adiciona ao fim da fila: { sku } ou { product_id }
export async function POST(request: Request) {
  try {
    await requireUser();
    const body = await request.json();
    const product = body.product_id
      ? await getById(Number(body.product_id))
      : await getBySku(String(body.sku ?? ""));
    if (!product) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 });
    await query(
      "INSERT INTO queue (product_id, position) SELECT $1, COALESCE(MAX(position), 0) + 1 FROM queue",
      [product.id]
    );
    return NextResponse.json({ queue: await listQueue() }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

// Reordena { order: [queue_id...] } ou substitui a fila { product_ids: [...] }
export async function PUT(request: Request) {
  try {
    await requireUser();
    const body = await request.json();
    if (Array.isArray(body.order)) {
      await query(
        `UPDATE queue SET position = x.pos
         FROM unnest($1::int[], $2::int[]) AS x(id, pos)
         WHERE queue.id = x.id`,
        [body.order.map(Number), body.order.map((_: number, i: number) => i + 1)]
      );
    } else if (Array.isArray(body.product_ids)) {
      await query("DELETE FROM queue");
      for (let i = 0; i < body.product_ids.length; i++) {
        await query("INSERT INTO queue (product_id, position) VALUES ($1,$2)", [
          Number(body.product_ids[i]),
          i + 1,
        ]);
      }
      await updateLiveState({ queue_index: -1 });
    } else {
      return NextResponse.json({ error: "Envie order[] ou product_ids[]" }, { status: 400 });
    }
    return NextResponse.json({ queue: await listQueue() });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function DELETE() {
  try {
    await requireUser();
    await query("DELETE FROM queue");
    await updateLiveState({ queue_index: -1 });
    return NextResponse.json({ queue: [] });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
