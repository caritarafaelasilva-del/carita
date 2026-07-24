"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { brl, economia, precoLiveDe } from "@/lib/format";
import type { LivePayload } from "@/lib/live";
import { useLiveState } from "@/lib/use-live-state";

const TIMER_STEPS = [30, 60, 90, 120];

export default function ApresentadorPage() {
  const [state, setState] = useLiveState();
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const timerStep = useRef(0);

  // Relógio para o cronômetro
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const act = useCallback(async (body: object): Promise<boolean> => {
    setError(null);
    const res = await fetch("/api/live/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Erro");
      return false;
    }
    setState(data.state);
    return true;
  }, []);

  const show = useCallback(async () => {
    const sku = inputRef.current?.value.trim() ?? "";
    if (!sku) {
      await act({ action: "next" });
      return;
    }
    if (await act({ action: "show", sku })) {
      if (inputRef.current) inputRef.current.value = "";
    }
  }, [act]);

  const notify = useCallback((msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), 1600);
  }, []);

  // Atalhos de teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const input = inputRef.current;
      const typing = document.activeElement === input && (input?.value.length ?? 0) > 0;

      if (e.key === "Enter") {
        e.preventDefault();
        show();
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (input) input.value = "";
        act({ action: "clear" });
        notify("Tela limpa");
      } else if (e.key === "ArrowRight" && !typing) {
        e.preventDefault();
        act({ action: "next" });
      } else if (e.key === "ArrowLeft" && !typing) {
        e.preventDefault();
        act({ action: "prev" });
      } else if (e.key === "F1") {
        e.preventDefault();
        const promo = stateRef.current?.mode === "promo";
        act({ action: "mode", mode: promo ? "normal" : "promo" });
        notify(promo ? "Promoção desligada" : "PROMOÇÃO RELÂMPAGO");
      } else if (e.key === "F5") {
        e.preventDefault();
        const black = stateRef.current?.mode === "blackout";
        act({ action: "mode", mode: black ? "normal" : "blackout" });
        notify(black ? "Tela normal" : "Tela preta");
      } else if (e.key === "F6") {
        e.preventDefault();
        const secs = TIMER_STEPS[timerStep.current % TIMER_STEPS.length];
        timerStep.current++;
        act({ action: "timer", seconds: secs });
        notify(`Cronômetro ${secs}s`);
      } else if (e.key === "F7") {
        e.preventDefault();
        act({ action: "price_visible", visible: false });
        notify("Preço oculto");
      } else if (e.key === "F8") {
        e.preventDefault();
        act({ action: "price_visible", visible: true });
        notify("Preço visível");
      } else if (e.key.toLowerCase() === "f" && e.ctrlKey) {
        e.preventDefault();
        input?.focus();
      } else if (e.key.toLowerCase() === "p" && e.ctrlKey) {
        e.preventDefault();
        const product = stateRef.current?.product;
        if (!product) return;
        const atual = ((product.preco_live ?? product.preco_normal) / 100).toFixed(2).replace(".", ",");
        const novo = prompt(`Novo preço live para ${product.sku} (atual ${atual}):`, atual);
        if (novo !== null) {
          act({ action: "price", product_id: product.id, preco_live: novo.trim() === "" ? null : novo });
          notify("Preço atualizado");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, show, notify]);

  // Ref espelho para os handlers de teclado lerem o estado atual
  const stateRef = useRef<LivePayload | null>(null);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const p = state?.product ?? null;
  const timerLeft = state?.timer_end
    ? Math.max(0, Math.ceil((new Date(state.timer_end).getTime() - now) / 1000))
    : null;

  return (
    <main className="flex min-h-screen flex-col bg-paper px-10 py-8">
      <header className="flex items-center justify-between">
        <div>
          <span className="font-display text-xl tracking-wide">Marieta</span>
          <span className="ml-3 text-[10px] font-medium tracking-[0.3em] uppercase text-muted">
            Apresentador
          </span>
        </div>
        <div className="flex items-center gap-5 text-[11px] tracking-[0.12em] uppercase text-muted">
          {state?.mode === "promo" && <span className="text-gold">● Promoção</span>}
          {state?.mode === "blackout" && <span>● Tela preta</span>}
          {state?.price_visible === 0 && <span>● Preço oculto</span>}
          {timerLeft !== null && timerLeft > 0 && <span className="text-gold">⏱ {timerLeft}s</span>}
          <Link href="/" className="hover:text-ink">← Painel</Link>
        </div>
      </header>

      <input
        ref={inputRef}
        autoFocus
        inputMode="numeric"
        placeholder="SKU"
        className="mt-8 w-full border-b-2 border-line bg-transparent pb-3 text-center font-display text-6xl tracking-widest outline-none transition-colors placeholder:text-line focus:border-gold"
      />
      <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted">
        <span>ENTER mostrar / próximo da fila</span>
        <span>·</span>
        <span>← → fila</span>
        <span>·</span>
        <span>ESC limpar</span>
        <span>·</span>
        <span>F1 promo · F5 tela preta · F6 cronômetro · F7/F8 preço · Ctrl+P alterar preço</span>
      </div>

      {error && <p className="mt-4 text-center text-sm text-danger">{error}</p>}
      {flash && <p className="mt-4 text-center text-sm text-gold">{flash}</p>}

      {p ? (
        <section className="mx-auto mt-8 flex w-full max-w-5xl flex-1 gap-10">
          <div className="flex w-2/5 items-start justify-center">
            {p.foto_principal ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.foto_principal} alt={p.nome} className="max-h-[52vh] w-full border border-line bg-white object-contain" />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center border border-line bg-white text-muted">
                sem foto
              </div>
            )}
          </div>
          <div className="flex-1">
            <p className="font-mono text-sm text-muted">
              SKU {p.sku}
              {p.codigo && <> · Cód. {p.codigo}</>}
            </p>
            <h2 className="mt-1 font-display text-4xl leading-tight">{p.nome}</h2>
            <p className="mt-2 text-sm text-muted">
              {[p.categoria, p.colecao].filter(Boolean).join(" · ") || "—"}
            </p>

            <div className="mt-6 flex items-end gap-8">
              <div>
                <p className="label">Preço live</p>
                <p className="font-display text-5xl text-gold">{brl(precoLiveDe(p))}</p>
              </div>
              {economia(p) > 0 && (
                <div>
                  <p className="label">De</p>
                  <p className="text-xl text-muted line-through">{brl(p.preco_normal)}</p>
                  <p className="mt-1 text-xs text-gold">economia de {brl(economia(p))}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex gap-10 text-sm">
              <div>
                <p className="label">Estoque</p>
                <p className={`font-display text-2xl ${p.estoque <= 5 ? "text-danger" : ""}`}>
                  {p.estoque}
                </p>
              </div>
              {p.material && (
                <div>
                  <p className="label">Material</p>
                  <p>{p.material}</p>
                </div>
              )}
              {p.cor && (
                <div>
                  <p className="label">Cor</p>
                  <p>{p.cor}</p>
                </div>
              )}
            </div>

            {p.observacoes && (
              <p className="mt-6 border-l-2 border-gold pl-4 text-sm text-muted">{p.observacoes}</p>
            )}
          </div>
        </section>
      ) : (
        <section className="flex flex-1 items-center justify-center">
          <p className="text-sm tracking-[0.25em] uppercase text-muted">
            Digite um SKU e pressione ENTER
          </p>
        </section>
      )}
    </main>
  );
}
