"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { brl } from "@/lib/format";
import type { Product } from "@/lib/products";

export default function ProdutosPage() {
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async (term: string) => {
    const res = await fetch(`/api/products?q=${encodeURIComponent(term)}`);
    if (res.ok) setProducts((await res.json()).products);
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  function onSearch(value: string) {
    setQ(value);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => load(value), 120);
  }

  async function toggleFavorito(p: Product) {
    await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorito: p.favorito ? 0 : 1 }),
    });
    load(q);
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl">Produtos</h1>
          <p className="mt-1 text-sm text-muted">
            Pesquise por SKU, código, nome, categoria, coleção, cor, material ou preço (ex.: 99)
          </p>
        </div>
        <button className="btn" onClick={() => setCreating(true)}>Novo produto</button>
      </div>

      <input
        className="input mt-6 max-w-xl"
        placeholder="Pesquisar…"
        value={q}
        onChange={(e) => onSearch(e.target.value)}
        autoFocus
      />

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] tracking-[0.15em] uppercase text-muted">
              <th className="px-4 py-3 font-medium">★</th>
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-4 py-3 font-medium">Produto</th>
              <th className="px-4 py-3 font-medium">Categoria</th>
              <th className="px-4 py-3 text-right font-medium">Preço</th>
              <th className="px-4 py-3 text-right font-medium">Preço live</th>
              <th className="px-4 py-3 text-right font-medium">Estoque</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => (
              <tr key={p.id} className={p.ativo ? "" : "opacity-40"}>
                <td className="px-4 py-2.5">
                  <button
                    className="cursor-pointer text-lg leading-none"
                    title={p.favorito ? "Remover dos favoritos" : "Favoritar"}
                    onClick={() => toggleFavorito(p)}
                  >
                    {p.favorito ? <span className="text-gold">★</span> : <span className="text-line">☆</span>}
                  </button>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">{p.sku}</td>
                <td className="px-4 py-2.5">{p.nome}</td>
                <td className="px-4 py-2.5 text-muted">{p.categoria ?? "—"}</td>
                <td className="px-4 py-2.5 text-right">{brl(p.preco_normal)}</td>
                <td className="px-4 py-2.5 text-right">
                  {p.preco_live !== null ? (
                    <span className="text-gold">{brl(p.preco_live)}</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={`px-4 py-2.5 text-right ${p.estoque <= 0 ? "text-danger" : ""}`}>
                  {p.estoque}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button className="btn-ghost !px-3 !py-1" onClick={() => setEditing(p)}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted">
                  Nenhum produto encontrado. Importe uma planilha ou cadastre manualmente.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(editing || creating) && (
        <ProductModal
          product={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSaved={() => {
            setEditing(null);
            setCreating(false);
            load(q);
          }}
        />
      )}
    </div>
  );
}

function ProductModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    sku: product?.sku ?? "",
    nome: product?.nome ?? "",
    codigo: product?.codigo ?? "",
    categoria: product?.categoria ?? "",
    colecao: product?.colecao ?? "",
    preco_normal: product ? (product.preco_normal / 100).toFixed(2).replace(".", ",") : "",
    preco_live:
      product?.preco_live != null ? (product.preco_live / 100).toFixed(2).replace(".", ",") : "",
    estoque: product ? String(product.estoque) : "0",
    foto_principal: product?.foto_principal ?? "",
    observacoes: product?.observacoes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    setError(null);
    const res = product
      ? await fetch(`/api/products/${product.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, sku: undefined }),
        })
      : await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
    if (res.ok) onSaved();
    else {
      setError((await res.json().catch(() => ({}))).error ?? "Erro ao salvar");
      setSaving(false);
    }
  }

  async function remove() {
    if (!product) return;
    if (!confirm(`Excluir o produto ${product.sku} — ${product.nome}?`)) return;
    await fetch(`/api/products/${product.id}`, { method: "DELETE" });
    onSaved();
  }

  const field = (label: string, k: keyof typeof form, props: object = {}) => (
    <div>
      <label className="label">{label}</label>
      <input className="input" value={form[k]} onChange={set(k)} {...props} />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-6" onClick={onClose}>
      <div
        className="max-h-full w-full max-w-2xl overflow-y-auto bg-white p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-2xl">{product ? "Editar produto" : "Novo produto"}</h2>
        <div className="mt-6 grid grid-cols-2 gap-4">
          {field("SKU", "sku", { disabled: !!product })}
          {field("Código", "codigo")}
          <div className="col-span-2">{field("Nome", "nome")}</div>
          {field("Categoria", "categoria")}
          {field("Coleção", "colecao")}
          {field("Preço normal (R$)", "preco_normal")}
          {field("Preço live (R$)", "preco_live", { placeholder: "vazio = sem preço de live" })}
          {field("Estoque", "estoque", { type: "number" })}
          {field("Foto (URL)", "foto_principal")}
          <div className="col-span-2">
            <label className="label">Observações</label>
            <textarea className="input" rows={2} value={form.observacoes} onChange={set("observacoes")} />
          </div>
        </div>
        {error && <p className="mt-4 text-sm text-danger">{error}</p>}
        <div className="mt-8 flex items-center justify-between">
          {product ? (
            <button className="cursor-pointer text-xs tracking-[0.15em] uppercase text-danger underline-offset-4 hover:underline" onClick={remove}>
              Excluir
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button className="btn-ghost" onClick={onClose}>Cancelar</button>
            <button className="btn" onClick={save} disabled={saving}>
              {saving ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
