import { query, queryOne } from "./db";

export type Product = {
  id: number;
  sku: string;
  codigo: string | null;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  colecao: string | null;
  preco_normal: number; // centavos
  preco_live: number | null; // centavos
  preco_pix: number | null;
  preco_atacado: number | null;
  estoque: number;
  foto_principal: string | null;
  foto_secundaria: string | null;
  peso: string | null;
  material: string | null;
  cor: string | null;
  fornecedor: string | null;
  data_cadastro: string | null;
  ativo: number;
  tags: string | null;
  palavras_chave: string | null;
  observacoes: string | null;
  favorito: number;
};

const COLS = `id, sku, codigo, nome, descricao, categoria, colecao,
  preco_normal, preco_live, preco_pix, preco_atacado, estoque,
  foto_principal, foto_secundaria, peso, material, cor, fornecedor,
  data_cadastro, ativo, tags, palavras_chave, observacoes, favorito`;

export function getBySku(sku: string): Promise<Product | null> {
  return queryOne<Product>(`SELECT ${COLS} FROM products WHERE lower(sku) = lower($1)`, [
    sku.trim(),
  ]);
}

export function getById(id: number): Promise<Product | null> {
  return queryOne<Product>(`SELECT ${COLS} FROM products WHERE id = $1`, [id]);
}

// Pesquisa unificada: SKU, código, nome, categoria, coleção, tags, cor,
// material, fornecedor e — se o termo for numérico — faixa de preço (ex.: "99" → R$99,xx).
export async function search(q: string, limit = 60): Promise<Product[]> {
  const term = q.trim();
  if (!term) {
    return query<Product>(`SELECT ${COLS} FROM products ORDER BY updated_at DESC LIMIT $1`, [
      limit,
    ]);
  }
  const like = `%${term}%`;
  const priceInt = /^\d+$/.test(term) ? Number(term) : -1;
  return query<Product>(
    `SELECT ${COLS} FROM products
     WHERE sku ILIKE $1 OR codigo ILIKE $1 OR nome ILIKE $1 OR categoria ILIKE $1
        OR colecao ILIKE $1 OR tags ILIKE $1 OR palavras_chave ILIKE $1
        OR cor ILIKE $1 OR material ILIKE $1 OR fornecedor ILIKE $1
        OR ($2 >= 0 AND COALESCE(preco_live, preco_normal) / 100 = $2)
     ORDER BY CASE WHEN lower(sku) = lower($3) THEN 0 ELSE 1 END, nome
     LIMIT $4`,
    [like, priceInt, term, limit]
  );
}

export type ProductInput = Partial<Omit<Product, "id">> & { sku: string; nome: string };

export async function upsertBySku(input: ProductInput): Promise<"inserted" | "updated"> {
  const existing = await getBySku(input.sku);
  if (existing) {
    // Campos ausentes na planilha (undefined) preservam o valor atual
    const merged: Product = { ...existing };
    for (const [k, v] of Object.entries(input)) {
      if (v !== undefined) (merged as Record<string, unknown>)[k] = v;
    }
    await query(
      `UPDATE products SET codigo=$1, nome=$2, descricao=$3, categoria=$4, colecao=$5,
        preco_normal=$6, preco_live=$7, preco_pix=$8, preco_atacado=$9, estoque=$10,
        foto_principal=$11, foto_secundaria=$12, peso=$13, material=$14, cor=$15,
        fornecedor=$16, data_cadastro=$17, ativo=$18, tags=$19, palavras_chave=$20,
        observacoes=$21, updated_at=now()
       WHERE id=$22`,
      [
        merged.codigo, merged.nome, merged.descricao, merged.categoria, merged.colecao,
        merged.preco_normal, merged.preco_live, merged.preco_pix, merged.preco_atacado,
        merged.estoque, merged.foto_principal, merged.foto_secundaria, merged.peso,
        merged.material, merged.cor, merged.fornecedor, merged.data_cadastro,
        merged.ativo, merged.tags, merged.palavras_chave, merged.observacoes, existing.id,
      ]
    );
    return "updated";
  }
  await query(
    `INSERT INTO products (sku, codigo, nome, descricao, categoria, colecao,
      preco_normal, preco_live, preco_pix, preco_atacado, estoque,
      foto_principal, foto_secundaria, peso, material, cor, fornecedor,
      data_cadastro, ativo, tags, palavras_chave, observacoes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
    [
      input.sku.trim(), input.codigo ?? null, input.nome, input.descricao ?? null,
      input.categoria ?? null, input.colecao ?? null, input.preco_normal ?? 0,
      input.preco_live ?? null, input.preco_pix ?? null, input.preco_atacado ?? null,
      input.estoque ?? 0, input.foto_principal ?? null, input.foto_secundaria ?? null,
      input.peso ?? null, input.material ?? null, input.cor ?? null,
      input.fornecedor ?? null, input.data_cadastro ?? null, input.ativo ?? 1,
      input.tags ?? null, input.palavras_chave ?? null, input.observacoes ?? null,
    ]
  );
  return "inserted";
}

// "1.234,56" | "1234.56" | "R$ 99,90" → centavos
export function parsePrecoToCents(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") return Math.round(raw * 100);
  let s = String(raw).replace(/[^\d.,-]/g, "").trim();
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
