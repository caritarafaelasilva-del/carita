import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query } from "@/lib/db";

function listLists() {
  return query(
    `SELECT l.id, l.nome, COUNT(i.product_id)::int AS itens
     FROM fav_lists l LEFT JOIN fav_items i ON i.list_id = l.id
     GROUP BY l.id ORDER BY l.nome`
  );
}

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ lists: await listLists() });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    const { nome } = await request.json();
    if (!nome?.trim()) return NextResponse.json({ error: "Informe o nome da lista" }, { status: 400 });
    try {
      await query("INSERT INTO fav_lists (nome) VALUES ($1)", [nome.trim()]);
    } catch {
      return NextResponse.json({ error: "Já existe uma lista com esse nome" }, { status: 409 });
    }
    return NextResponse.json({ lists: await listLists() }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
