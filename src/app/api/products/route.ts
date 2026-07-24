import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { getBySku, search, upsertBySku, parsePrecoToCents } from "@/lib/products";

export async function GET(request: Request) {
  try {
    await requireUser();
    const url = new URL(request.url);
    const sku = url.searchParams.get("sku");
    if (sku) {
      const product = await getBySku(sku);
      if (!product) return NextResponse.json({ error: "SKU não encontrado" }, { status: 404 });
      return NextResponse.json({ product });
    }
    const q = url.searchParams.get("q") ?? "";
    return NextResponse.json({ products: await search(q) });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    const body = await request.json();
    if (!body.sku?.trim() || !body.nome?.trim()) {
      return NextResponse.json({ error: "SKU e nome são obrigatórios" }, { status: 400 });
    }
    if (await getBySku(body.sku)) {
      return NextResponse.json({ error: "Já existe produto com esse SKU" }, { status: 409 });
    }
    await upsertBySku({
      sku: body.sku.trim(),
      nome: body.nome.trim(),
      codigo: body.codigo || undefined,
      categoria: body.categoria || undefined,
      colecao: body.colecao || undefined,
      preco_normal: parsePrecoToCents(body.preco_normal) ?? 0,
      preco_live: parsePrecoToCents(body.preco_live) ?? undefined,
      estoque: Number(body.estoque) || 0,
      foto_principal: body.foto_principal || undefined,
      observacoes: body.observacoes || undefined,
    });
    return NextResponse.json({ product: await getBySku(body.sku) }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
