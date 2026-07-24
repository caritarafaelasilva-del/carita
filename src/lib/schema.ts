// Schema Postgres — usado tanto pelo Supabase (produção) quanto pelo PGlite (dev).
// Idempotente: roda a cada cold start protegido por IF NOT EXISTS.
export const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operador',
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku TEXT UNIQUE NOT NULL,
    codigo TEXT,
    nome TEXT NOT NULL,
    descricao TEXT,
    categoria TEXT,
    colecao TEXT,
    preco_normal INTEGER NOT NULL DEFAULT 0,
    preco_live INTEGER,
    preco_pix INTEGER,
    preco_atacado INTEGER,
    estoque INTEGER NOT NULL DEFAULT 0,
    foto_principal TEXT,
    foto_secundaria TEXT,
    peso TEXT,
    material TEXT,
    cor TEXT,
    fornecedor TEXT,
    data_cadastro TEXT,
    ativo INTEGER NOT NULL DEFAULT 1,
    tags TEXT,
    palavras_chave TEXT,
    observacoes TEXT,
    favorito INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_products_sku ON products (lower(sku));
  CREATE INDEX IF NOT EXISTS idx_products_nome ON products (nome);

  CREATE TABLE IF NOT EXISTS queue (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    position INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS fav_lists (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS fav_items (
    list_id INTEGER NOT NULL REFERENCES fav_lists(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE (list_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS live_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    version INTEGER NOT NULL DEFAULT 0,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    mode TEXT NOT NULL DEFAULT 'normal',
    price_visible INTEGER NOT NULL DEFAULT 1,
    timer_end TEXT,
    queue_index INTEGER NOT NULL DEFAULT -1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS presentations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    sku TEXT NOT NULL,
    shown_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    shown_by TEXT
  );

  INSERT INTO live_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
`;
