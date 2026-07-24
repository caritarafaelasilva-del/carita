import { scryptSync, randomBytes } from "node:crypto";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

// Camada única de acesso a dados, dialeto Postgres.
// - Produção (Vercel): DATABASE_URL apontando para o Supabase, driver "pg".
// - Desenvolvimento: sem DATABASE_URL, usa PGlite (Postgres em WASM) em data/pgdata.
export type Row = Record<string, unknown>;

interface Backend {
  query(text: string, params?: unknown[]): Promise<Row[]>;
  exec(sql: string): Promise<void>;
}

async function createBackend(): Promise<Backend> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      connectionString: url,
      max: 3,
      ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
    });
    return {
      query: async (text, params = []) => (await pool.query(text, params as never[])).rows,
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = new PGlite(path.join(process.cwd(), "data", "pgdata"));
  return {
    query: async (text, params = []) => (await lite.query(text, params as never[])).rows as Row[],
    exec: async (sql) => {
      await lite.exec(sql);
    },
  };
}

async function init(): Promise<Backend> {
  const backend = await createBackend();
  await backend.exec(SCHEMA_SQL);
  const users = await backend.query("SELECT COUNT(*)::int AS c FROM users");
  if ((users[0].c as number) === 0) {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync("marieta123", salt, 64).toString("hex");
    await backend.query(
      "INSERT INTO users (username, name, role, password_hash) VALUES ($1,$2,$3,$4)",
      ["admin", "Administrador", "administrador", `${salt}$${hash}`]
    );
  }
  return backend;
}

// Singleton por processo (sobrevive ao HMR e é reaproveitado entre invocações warm na Vercel).
// Se a inicialização falhar (ex.: lock momentâneo do PGlite), o cache é limpo
// para a próxima chamada tentar de novo em vez de repetir o erro para sempre.
const g = globalThis as unknown as { __marietaPg?: Promise<Backend> };

function getBackend(): Promise<Backend> {
  if (!g.__marietaPg) {
    g.__marietaPg = init().catch((err) => {
      g.__marietaPg = undefined;
      throw err;
    });
  }
  return g.__marietaPg;
}

export function query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]> {
  return getBackend().then((b) => b.query(text, params)) as Promise<T[]>;
}

export async function queryOne<T extends Row = Row>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
