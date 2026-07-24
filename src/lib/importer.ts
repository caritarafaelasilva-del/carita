import * as XLSX from "xlsx";
import { query } from "./db";
import { parsePrecoToCents, type ProductInput } from "./products";

// Normaliza cabeçalhos: minúsculas, sem acentos, sem espaços/pontuação
function norm(h: string): string {
  return h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

// Mapeia variações de cabeçalho (Bling e afins) para os campos internos
const HEADER_MAP: Record<string, string> = {
  sku: "sku",
  codigosku: "sku",
  codigo: "codigo",
  codigoproduto: "codigo",
  descricao: "nome",
  nome: "nome",
  produto: "nome",
  descricaocomplementar: "descricao",
  descricaolonga: "descricao",
  categoria: "categoria",
  colecao: "colecao",
  preco: "preco_normal",
  preconormal: "preco_normal",
  precovenda: "preco_normal",
  precopromocional: "preco_live",
  precolive: "preco_live",
  precopix: "preco_pix",
  precoatacado: "preco_atacado",
  estoque: "estoque",
  estoqueatual: "estoque",
  saldo: "estoque",
  fotoprincipal: "foto_principal",
  foto: "foto_principal",
  imagem: "foto_principal",
  urlimagem: "foto_principal",
  fotosecundaria: "foto_secundaria",
  peso: "peso",
  pesoliquido: "peso",
  material: "material",
  cor: "cor",
  fornecedor: "fornecedor",
  datacadastro: "data_cadastro",
  ativo: "ativo",
  situacao: "ativo",
  tags: "tags",
  palavraschave: "palavras_chave",
  observacoes: "observacoes",
};

export type ImportRow = {
  linha: number;
  sku: string;
  nome: string;
  status: "novo" | "atualizar" | "erro" | "duplicado";
  erro?: string;
  input?: ProductInput;
};

export type ImportPreview = {
  total: number;
  novos: number;
  atualizados: number;
  erros: number;
  duplicados: number;
  colunasReconhecidas: string[];
  colunasIgnoradas: string[];
  linhas: ImportRow[];
};

export async function parseFile(buffer: Buffer, filename: string): Promise<ImportPreview> {
  // CSV: raw=true impede o SheetJS de converter "129,90" em número usando
  // vírgula como separador de milhar — os valores chegam como texto e o
  // parsePrecoToCents trata o formato brasileiro. XLSX mantém células tipadas.
  const isCsv = /\.(csv|txt)$/i.test(filename);
  const wb = XLSX.read(buffer, { type: "buffer", codepage: 65001, raw: isCsv });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (rows.length === 0) {
    return { total: 0, novos: 0, atualizados: 0, erros: 0, duplicados: 0, colunasReconhecidas: [], colunasIgnoradas: [], linhas: [] };
  }

  const headers = Object.keys(rows[0]);
  const mapping: Record<string, string> = {};
  const ignoradas: string[] = [];
  for (const h of headers) {
    const target = HEADER_MAP[norm(h)];
    if (target && !Object.values(mapping).includes(target)) mapping[h] = target;
    else ignoradas.push(h);
  }

  // Uma consulta só para saber quais SKUs já existem (guarda a grafia do banco)
  const allSkus = rows
    .map((r) => {
      for (const [orig, target] of Object.entries(mapping)) {
        if (target === "sku") return String(r[orig] ?? "").trim().toLowerCase();
      }
      return "";
    })
    .filter(Boolean);
  const existingRows = await query<{ sku: string }>(
    "SELECT sku FROM products WHERE lower(sku) = ANY($1)",
    [allSkus]
  );
  const existing = new Map(existingRows.map((r) => [r.sku.toLowerCase(), r.sku]));

  const seen = new Set<string>();
  const linhas: ImportRow[] = rows.map((row, i) => {
    const linha = i + 2; // linha 1 é o cabeçalho
    const rec: Record<string, unknown> = {};
    for (const [orig, target] of Object.entries(mapping)) rec[target] = row[orig];

    let sku = String(rec.sku ?? "").trim();
    const nome = String(rec.nome ?? "").trim();
    if (!sku) return { linha, sku: "", nome, status: "erro", erro: "SKU vazio" };
    if (!nome) return { linha, sku, nome: "", status: "erro", erro: "Nome/Descrição vazio" };
    if (seen.has(sku.toLowerCase()))
      return { linha, sku, nome, status: "duplicado", erro: "SKU repetido no arquivo" };
    seen.add(sku.toLowerCase());

    const canonical = existing.get(sku.toLowerCase());
    if (canonical) sku = canonical; // usa a grafia do banco para o upsert casar

    const precoNormal = parsePrecoToCents(rec.preco_normal);
    const estoqueNum = rec.estoque === "" ? null : Number(String(rec.estoque).replace(",", "."));
    if (rec.estoque !== "" && rec.estoque !== undefined && !Number.isFinite(estoqueNum))
      return { linha, sku, nome, status: "erro", erro: `Estoque inválido: ${rec.estoque}` };

    const ativoRaw = norm(String(rec.ativo ?? ""));
    const input: ProductInput = {
      sku,
      nome,
      codigo: str(rec.codigo),
      descricao: str(rec.descricao),
      categoria: str(rec.categoria),
      colecao: str(rec.colecao),
      preco_normal: precoNormal ?? undefined,
      preco_live: parsePrecoToCents(rec.preco_live) ?? undefined,
      preco_pix: parsePrecoToCents(rec.preco_pix) ?? undefined,
      preco_atacado: parsePrecoToCents(rec.preco_atacado) ?? undefined,
      estoque: estoqueNum !== null && Number.isFinite(estoqueNum) ? Math.trunc(estoqueNum!) : undefined,
      foto_principal: str(rec.foto_principal),
      foto_secundaria: str(rec.foto_secundaria),
      peso: str(rec.peso),
      material: str(rec.material),
      cor: str(rec.cor),
      fornecedor: str(rec.fornecedor),
      data_cadastro: str(rec.data_cadastro),
      ativo: rec.ativo === "" || rec.ativo === undefined ? undefined : ativoRaw === "sim" || ativoRaw === "ativo" || ativoRaw === "1" || ativoRaw === "true" ? 1 : 0,
      tags: str(rec.tags),
      palavras_chave: str(rec.palavras_chave),
      observacoes: str(rec.observacoes),
    };
    const status = canonical ? "atualizar" : "novo";
    return { linha, sku, nome, status, input };
  });

  return {
    total: linhas.length,
    novos: linhas.filter((l) => l.status === "novo").length,
    atualizados: linhas.filter((l) => l.status === "atualizar").length,
    erros: linhas.filter((l) => l.status === "erro").length,
    duplicados: linhas.filter((l) => l.status === "duplicado").length,
    colunasReconhecidas: Object.keys(mapping),
    colunasIgnoradas: ignoradas,
    linhas,
  };
}

// Colunas na ordem usada no INSERT em lote
const UPSERT_COLS = [
  "sku", "codigo", "nome", "descricao", "categoria", "colecao",
  "preco_normal", "preco_live", "preco_pix", "preco_atacado", "estoque",
  "foto_principal", "foto_secundaria", "peso", "material", "cor", "fornecedor",
  "data_cadastro", "ativo", "tags", "palavras_chave", "observacoes",
] as const;

const CHUNK = 100;

// Sentinela para colunas NOT NULL (preco_normal, estoque, ativo): o Postgres
// valida NOT NULL antes de resolver o ON CONFLICT, então não dá para enviar
// NULL nem quando a linha vai cair no UPDATE. O CASE devolve o valor atual.
const SENT = -999999999;
const NOT_NULL_INTS = ["preco_normal", "estoque", "ativo"] as const;

// Upsert em lote: campos ausentes preservam o valor atual do banco.
export async function applyImport(
  preview: ImportPreview
): Promise<{ inseridos: number; atualizados: number }> {
  const rows = preview.linhas.filter(
    (l) => l.input && (l.status === "novo" || l.status === "atualizar")
  );
  let inseridos = 0;
  let atualizados = 0;

  const setClauses = UPSERT_COLS.filter((c) => c !== "sku" && c !== "nome")
    .map((c) =>
      (NOT_NULL_INTS as readonly string[]).includes(c)
        ? `${c} = CASE WHEN EXCLUDED.${c} = ${SENT} THEN products.${c} ELSE EXCLUDED.${c} END`
        : `${c} = COALESCE(EXCLUDED.${c}, products.${c})`
    )
    .join(", ");

  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const params: unknown[] = [];
    const values = chunk
      .map((l) => {
        const inp = l.input!;
        // linhas novas recebem defaults; nas atualizações NULL preserva o atual
        const isNew = l.status === "novo";
        const vals: unknown[] = [
          inp.sku, inp.codigo ?? null, inp.nome, inp.descricao ?? null,
          inp.categoria ?? null, inp.colecao ?? null,
          inp.preco_normal ?? (isNew ? 0 : SENT), inp.preco_live ?? null,
          inp.preco_pix ?? null, inp.preco_atacado ?? null,
          inp.estoque ?? (isNew ? 0 : SENT),
          inp.foto_principal ?? null, inp.foto_secundaria ?? null, inp.peso ?? null,
          inp.material ?? null, inp.cor ?? null, inp.fornecedor ?? null,
          inp.data_cadastro ?? null, inp.ativo ?? (isNew ? 1 : SENT),
          inp.tags ?? null, inp.palavras_chave ?? null, inp.observacoes ?? null,
        ];
        const base = params.length;
        params.push(...vals);
        return `(${vals.map((_, j) => `$${base + j + 1}`).join(",")})`;
      })
      .join(",");

    const result = await query<{ inserted: boolean }>(
      `INSERT INTO products (${UPSERT_COLS.join(", ")})
       VALUES ${values}
       ON CONFLICT (sku) DO UPDATE SET nome = EXCLUDED.nome, ${setClauses}, updated_at = now()
       RETURNING (xmax = 0) AS inserted`,
      params
    );
    for (const r of result) {
      if (r.inserted) inseridos++;
      else atualizados++;
    }
  }
  return { inseridos, atualizados };
}

function str(v: unknown): string | undefined {
  const s = String(v ?? "").trim();
  return s ? s : undefined;
}
