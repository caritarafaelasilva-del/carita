"use client";

import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";

type FavList = { id: number; nome: string; itens: number };
type FavItem = {
  id: number;
  sku: string;
  nome: string;
  categoria: string | null;
  preco_normal: number;
  preco_live: number | null;
  estoque: number;
  foto_principal: string | null;
};

export default function FavoritosPage() {
  const [lists, setLists] = useState<FavList[]>([]);
  const [selected, setSelected] = useState<FavList | null>(null);
  const [items, setItems] = useState<FavItem[]>([]);
  const [newList, setNewList] = useState("");
  const [sku, setSku] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const loadLists = useCallback(async () => {
    const res = await fetch("/api/favorites");
    if (res.ok) setLists((await res.json()).lists);
  }, []);

  const loadItems = useCallback(async (list: FavList) => {
    const res = await fetch(`/api/favorites/${list.id}`);
    if (res.ok) setItems((await res.json()).items);
  }, []);

  useEffect(() => {
    loadLists();
  }, [loadLists]);

  useEffect(() => {
    if (selected) loadItems(selected);
    else setItems([]);
  }, [selected, loadItems]);

  async function createList(e: React.FormEvent) {
    e.preventDefault();
    if (!newList.trim()) return;
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: newList.trim() }),
    });
    if (res.ok) {
      setNewList("");
      loadLists();
    } else setMsg((await res.json().catch(() => ({}))).error ?? "Erro");
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !sku.trim()) return;
    setMsg(null);
    const res = await fetch(`/api/favorites/${selected.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sku: sku.trim() }),
    });
    if (res.ok) {
      setSku("");
      loadItems(selected);
      loadLists();
    } else setMsg((await res.json().catch(() => ({}))).error ?? "Erro");
  }

  async function removeItem(item: FavItem) {
    if (!selected) return;
    await fetch(`/api/favorites/${selected.id}?product_id=${item.id}`, { method: "DELETE" });
    loadItems(selected);
    loadLists();
  }

  async function deleteList(list: FavList) {
    if (!confirm(`Apagar a lista "${list.nome}"?`)) return;
    await fetch(`/api/favorites/${list.id}`, { method: "DELETE" });
    if (selected?.id === list.id) setSelected(null);
    loadLists();
  }

  async function useAsQueue() {
    if (!selected || items.length === 0) return;
    if (!confirm(`Substituir a fila atual pelos ${items.length} itens de "${selected.nome}"?`)) return;
    await fetch("/api/queue", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_ids: items.map((i) => i.id) }),
    });
    setMsg(`Fila substituída pela lista "${selected.nome}".`);
  }

  return (
    <div>
      <h1 className="font-display text-3xl">Favoritos</h1>
      <p className="mt-1 text-sm text-muted">
        Crie listas por live — ex.: Live quarta, Live prata, Live kits — e use como fila.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside>
          <form onSubmit={createList} className="flex gap-2">
            <input
              className="input"
              placeholder="Nova lista…"
              value={newList}
              onChange={(e) => setNewList(e.target.value)}
            />
            <button className="btn-ghost shrink-0">Criar</button>
          </form>
          <ul className="mt-4 space-y-px">
            {lists.map((l) => (
              <li
                key={l.id}
                className={`card flex cursor-pointer items-center justify-between px-4 py-3 text-sm transition-colors ${
                  selected?.id === l.id ? "border-gold" : "hover:border-ink"
                }`}
                onClick={() => setSelected(l)}
              >
                <span>
                  {l.nome} <span className="text-muted">({l.itens})</span>
                </span>
                <button
                  className="cursor-pointer text-muted hover:text-danger"
                  title="Apagar lista"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteList(l);
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section>
          {selected ? (
            <>
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-xl">{selected.nome}</h2>
                <button className="btn" disabled={items.length === 0} onClick={useAsQueue}>
                  Usar como fila
                </button>
              </div>
              <form onSubmit={addItem} className="mt-4 flex max-w-md gap-2">
                <input
                  className="input"
                  placeholder="Adicionar por SKU…"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
                <button className="btn-ghost shrink-0">Adicionar</button>
              </form>
              {msg && <p className="mt-3 text-sm text-gold">{msg}</p>}
              <ul className="mt-5 space-y-px">
                {items.map((item) => (
                  <li key={item.id} className="card flex items-center gap-4 px-5 py-3">
                    {item.foto_principal ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.foto_principal} alt="" className="h-12 w-12 object-cover" />
                    ) : (
                      <div className="h-12 w-12 bg-paper" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="mr-3 font-mono text-xs text-muted">{item.sku}</span>
                        {item.nome}
                      </p>
                      <p className="text-xs text-muted">
                        {brl(item.preco_live ?? item.preco_normal)} · estoque {item.estoque}
                      </p>
                    </div>
                    <button
                      className="cursor-pointer px-2 text-muted hover:text-danger"
                      onClick={() => removeItem(item)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {items.length === 0 && (
                <p className="mt-6 text-sm text-muted">Lista vazia. Adicione produtos pelo SKU.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">Selecione ou crie uma lista ao lado.</p>
          )}
        </section>
      </div>
    </div>
  );
}
