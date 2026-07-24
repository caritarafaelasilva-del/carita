"use client";

import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";

type QueueItem = {
  queue_id: number;
  position: number;
  id: number;
  sku: string;
  codigo: string | null;
  nome: string;
  categoria: string | null;
  preco_normal: number;
  preco_live: number | null;
  estoque: number;
  foto_principal: string | null;
};

export default function FilaPage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [sku, setSku] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/queue");
    if (res.ok) {
      const data = await res.json();
      setQueue(data.queue);
      setQueueIndex(data.queue_index);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!sku.trim()) return;
    setError(null);
    const res = await fetch("/api/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sku: sku.trim() }),
    });
    if (res.ok) {
      setSku("");
      load();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? "Erro");
    }
  }

  async function reorder(newQueue: QueueItem[]) {
    setQueue(newQueue);
    await fetch("/api/queue", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: newQueue.map((i) => i.queue_id) }),
    });
    load();
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= queue.length) return;
    const next = [...queue];
    [next[index], next[target]] = [next[target], next[index]];
    reorder(next);
  }

  async function remove(item: QueueItem) {
    await fetch(`/api/queue/${item.queue_id}`, { method: "DELETE" });
    load();
  }

  async function duplicate(item: QueueItem) {
    await fetch("/api/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: item.id }),
    });
    load();
  }

  async function clearAll() {
    if (!confirm("Limpar toda a fila?")) return;
    await fetch("/api/queue", { method: "DELETE" });
    load();
  }

  function onDrop(targetIndex: number) {
    if (dragId === null) return;
    const from = queue.findIndex((i) => i.queue_id === dragId);
    if (from < 0 || from === targetIndex) return;
    const next = [...queue];
    const [moved] = next.splice(from, 1);
    next.splice(targetIndex, 0, moved);
    setDragId(null);
    reorder(next);
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl">Fila de apresentação</h1>
          <p className="mt-1 text-sm text-muted">
            Monte a sequência antes da live. No apresentador, ENTER com o campo vazio avança para o próximo.
          </p>
        </div>
        {queue.length > 0 && (
          <button className="btn-ghost" onClick={clearAll}>Limpar fila</button>
        )}
      </div>

      <form onSubmit={add} className="mt-6 flex max-w-xl gap-3">
        <input
          className="input"
          placeholder="Adicionar por SKU…"
          value={sku}
          onChange={(e) => setSku(e.target.value)}
          autoFocus
        />
        <button className="btn">Adicionar</button>
      </form>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}

      <ol className="mt-8 space-y-px">
        {queue.map((item, i) => (
          <li
            key={item.queue_id}
            draggable
            onDragStart={() => setDragId(item.queue_id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => onDrop(i)}
            className={`card flex cursor-grab items-center gap-4 px-5 py-3 ${
              i === queueIndex ? "border-gold" : ""
            }`}
          >
            <span className="w-8 text-right font-display text-lg text-muted">{i + 1}</span>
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
                {i === queueIndex && <span className="ml-2 text-gold">— no ar agora</span>}
              </p>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <button className="cursor-pointer px-2 py-1 hover:text-ink" title="Subir" onClick={() => move(i, -1)}>↑</button>
              <button className="cursor-pointer px-2 py-1 hover:text-ink" title="Descer" onClick={() => move(i, 1)}>↓</button>
              <button className="cursor-pointer px-2 py-1 hover:text-ink" title="Duplicar" onClick={() => duplicate(item)}>⧉</button>
              <button className="cursor-pointer px-2 py-1 hover:text-danger" title="Remover" onClick={() => remove(item)}>×</button>
            </div>
          </li>
        ))}
      </ol>
      {queue.length === 0 && (
        <p className="mt-10 text-sm text-muted">Fila vazia. Adicione SKUs acima ou use uma lista de favoritos.</p>
      )}
    </div>
  );
}
