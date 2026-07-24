import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query } from "@/lib/db";
import { getBySku, getById } from "@/lib/products";

function listItems(listId: number) {
  return query(
    `SELECT p.id, p.sku, p.codigo, p.nome, p.categoria, p.preco_normal, p.preco_live,
            p.estoque, p.foto_principal
     FROM fav_items i JOIN products p ON p.id = i.product_id
     WHERE i.list_id = $1 ORDER BY p.nome`,
    [listId]
  );
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    return NextResponse.json({ items: await listItems(Number(id)) });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

// Adiciona produto à lista: { sku } ou { product_id }
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const body = await request.json();
    const product = body.product_id
      ? await getById(Number(body.product_id))
      : await getBySku(String(body.sku ?? ""));
    if (!product) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 });
    await query(
      "INSERT INTO fav_items (list_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
      [Number(id), product.id]
    );
    return NextResponse.json({ items: await listItems(Number(id)) }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

// ?product_id=N remove item; sem parâmetro apaga a lista inteira
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const url = new URL(request.url);
    const productId = url.searchParams.get("product_id");
    if (productId) {
      await query("DELETE FROM fav_items WHERE list_id = $1 AND product_id = $2", [
        Number(id),
        Number(productId),
      ]);
      return NextResponse.json({ items: await listItems(Number(id)) });
    }
    await query("DELETE FROM fav_lists WHERE id = $1", [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
