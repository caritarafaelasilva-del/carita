export function brl(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function precoLiveDe(p: { preco_normal: number; preco_live: number | null }): number {
  return p.preco_live ?? p.preco_normal;
}

export function economia(p: { preco_normal: number; preco_live: number | null }): number {
  return p.preco_live !== null && p.preco_live < p.preco_normal
    ? p.preco_normal - p.preco_live
    : 0;
}
