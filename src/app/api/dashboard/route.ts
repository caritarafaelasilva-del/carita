import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

const TZ = "America/Sao_Paulo";

export async function GET() {
  try {
    await requireUser();
    const one = async (sql: string) => (await queryOne<{ v: number }>(sql))?.v ?? 0;

    const stats = {
      totalProdutos: await one("SELECT COUNT(*)::int AS v FROM products"),
      produtosAtivos: await one("SELECT COUNT(*)::int AS v FROM products WHERE ativo = 1"),
      esgotados: await one("SELECT COUNT(*)::int AS v FROM products WHERE estoque <= 0"),
      estoqueTotal: await one("SELECT COALESCE(SUM(estoque),0)::int AS v FROM products"),
      apresentadosHoje: await one(
        `SELECT COUNT(*)::int AS v FROM presentations
         WHERE (shown_at AT TIME ZONE '${TZ}')::date = (now() AT TIME ZONE '${TZ}')::date`
      ),
      naFila: await one("SELECT COUNT(*)::int AS v FROM queue"),
      nuncaApresentados: await one(
        "SELECT COUNT(*)::int AS v FROM products WHERE id NOT IN (SELECT DISTINCT product_id FROM presentations WHERE product_id IS NOT NULL)"
      ),
    };

    const maisApresentados = await query(
      `SELECT p.sku, p.nome, p.foto_principal, COUNT(*)::int AS vezes
       FROM presentations pr JOIN products p ON p.id = pr.product_id
       GROUP BY p.id ORDER BY vezes DESC LIMIT 8`
    );

    const ultimosApresentados = await query(
      `SELECT p.sku, p.nome, p.foto_principal, pr.shown_at
       FROM presentations pr JOIN products p ON p.id = pr.product_id
       ORDER BY pr.id DESC LIMIT 8`
    );

    return NextResponse.json({ stats, maisApresentados, ultimosApresentados });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
