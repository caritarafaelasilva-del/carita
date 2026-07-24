import { query, queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

const TZ = "America/Sao_Paulo";

export default async function DashboardPage() {
  const one = async (sql: string) => (await queryOne<{ v: number }>(sql))?.v ?? 0;

  const stats = [
    { label: "Produtos cadastrados", value: await one("SELECT COUNT(*)::int AS v FROM products") },
    { label: "Produtos ativos", value: await one("SELECT COUNT(*)::int AS v FROM products WHERE ativo = 1") },
    { label: "Peças em estoque", value: await one("SELECT COALESCE(SUM(estoque),0)::int AS v FROM products") },
    { label: "Esgotados", value: await one("SELECT COUNT(*)::int AS v FROM products WHERE estoque <= 0") },
    {
      label: "Apresentados hoje",
      value: await one(
        `SELECT COUNT(*)::int AS v FROM presentations
         WHERE (shown_at AT TIME ZONE '${TZ}')::date = (now() AT TIME ZONE '${TZ}')::date`
      ),
    },
    { label: "Na fila", value: await one("SELECT COUNT(*)::int AS v FROM queue") },
  ];

  const maisApresentados = (await query(
    `SELECT p.sku, p.nome, COUNT(*)::int AS vezes
     FROM presentations pr JOIN products p ON p.id = pr.product_id
     GROUP BY p.id ORDER BY vezes DESC LIMIT 8`
  )) as { sku: string; nome: string; vezes: number }[];

  const nuncaApresentados = await one(
    "SELECT COUNT(*)::int AS v FROM products WHERE id NOT IN (SELECT DISTINCT product_id FROM presentations WHERE product_id IS NOT NULL)"
  );

  return (
    <div>
      <h1 className="font-display text-3xl">Dashboard</h1>
      <p className="mt-1 text-sm text-muted">Visão geral da operação</p>

      <div className="mt-8 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className="bg-white p-6">
            <p className="font-display text-3xl">{s.value.toLocaleString("pt-BR")}</p>
            <p className="mt-1 text-[11px] tracking-[0.12em] uppercase text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="card p-7">
          <h2 className="text-[11px] font-medium tracking-[0.25em] uppercase text-muted">
            Mais apresentados
          </h2>
          {maisApresentados.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nenhuma apresentação registrada ainda.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {maisApresentados.map((p) => (
                <li key={p.sku} className="flex items-baseline justify-between py-2.5 text-sm">
                  <span>
                    <span className="mr-3 font-mono text-xs text-muted">{p.sku}</span>
                    {p.nome}
                  </span>
                  <span className="text-muted">{p.vezes}×</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-7">
          <h2 className="text-[11px] font-medium tracking-[0.25em] uppercase text-muted">
            Atenção
          </h2>
          <p className="mt-4 text-sm">
            <span className="font-display text-2xl">{nuncaApresentados}</span>{" "}
            <span className="text-muted">produtos nunca apresentados em live</span>
          </p>
        </section>
      </div>
    </div>
  );
}
