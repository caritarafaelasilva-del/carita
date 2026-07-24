import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query } from "@/lib/db";
import { getById, parsePrecoToCents } from "@/lib/products";

// Campos editáveis via PATCH; preços chegam em reais (string ou número) e viram centavos
const TEXT_FIELDS = [
  "codigo", "nome", "descricao", "categoria", "colecao", "foto_principal",
  "foto_secundaria", "peso", "material", "cor", "fornecedor", "tags",
  "palavras_chave", "observacoes",
] as const;
const PRICE_FIELDS = ["preco_normal", "preco_live", "preco_pix", "preco_atacado"] as const;
const INT_FIELDS = ["estoque", "ativo", "favorito"] as const;

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const product = await getById(Number(id));
    if (!product) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 });

    const body = await request.json();
    const sets: string[] = [];
    const values: unknown[] = [];
    const push = (field: string, value: unknown) => {
      values.push(value);
      sets.push(`${field} = $${values.length}`);
    };
    for (const f of TEXT_FIELDS) {
      if (f in body) push(f, body[f] === "" || body[f] === null ? null : String(body[f]));
    }
    for (const f of PRICE_FIELDS) {
      if (f in body) push(f, body[f] === "" || body[f] === null ? null : parsePrecoToCents(body[f]));
    }
    for (const f of INT_FIELDS) {
      if (f in body) push(f, Number(body[f]) || 0);
    }
    if (sets.length === 0) return NextResponse.json({ error: "Nada para atualizar" }, { status: 400 });

    values.push(product.id);
    await query(
      `UPDATE products SET ${sets.join(", ")}, updated_at = now() WHERE id = $${values.length}`,
      values
    );
    return NextResponse.json({ product: await getById(product.id) });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    await query("DELETE FROM products WHERE id = $1", [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
