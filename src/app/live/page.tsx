"use client";

import { useEffect, useState } from "react";
import { brl, economia, precoLiveDe } from "@/lib/format";
import { useLiveState } from "@/lib/use-live-state";

// Tela exibida para a câmera: só foto, código, nome, preço e estoque.
export default function LivePage() {
  const [state] = useLiveState();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  if (state?.mode === "blackout") {
    return <main className="fixed inset-0 bg-black" />;
  }

  const p = state?.product ?? null;
  const promo = state?.mode === "promo";
  const showPrice = state?.price_visible !== 0;
  const timerLeft = state?.timer_end
    ? Math.max(0, Math.ceil((new Date(state.timer_end).getTime() - now) / 1000))
    : null;
  const timerActive = timerLeft !== null && timerLeft > 0;
  const timerEnded = timerLeft === 0;

  if (!p) {
    return (
      <main className="fixed inset-0 flex flex-col items-center justify-center bg-paper">
        <h1 className="font-display text-7xl tracking-wide">Marieta</h1>
        <p className="mt-4 text-sm font-medium tracking-[0.5em] uppercase text-muted">Semijoias</p>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 flex bg-paper">
      <div className="flex w-1/2 items-center justify-center p-12">
        {p.foto_principal ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.foto_principal}
            alt={p.nome}
            className="max-h-full max-w-full border border-line bg-white object-contain"
          />
        ) : (
          <div className="flex aspect-square w-full max-w-xl items-center justify-center border border-line bg-white">
            <span className="font-display text-6xl text-line">M</span>
          </div>
        )}
      </div>

      <div className="flex w-1/2 flex-col justify-center pr-16 pl-4">
        {promo && (
          <div className="mb-8 flex items-center gap-4">
            <span className="animate-pulse bg-ink px-5 py-2 text-sm font-medium tracking-[0.35em] uppercase text-white">
              Promoção relâmpago
            </span>
            {timerActive && (
              <span className="font-display text-4xl tabular-nums text-gold">{timerLeft}s</span>
            )}
          </div>
        )}
        {!promo && timerActive && (
          <p className="mb-8 font-display text-4xl tabular-nums text-gold">{timerLeft}s</p>
        )}
        {timerEnded && (
          <p className="mb-8 animate-pulse font-display text-4xl text-danger">Tempo esgotado</p>
        )}

        <p className="font-display text-6xl tracking-widest text-muted">{p.sku}</p>
        <h1 className="mt-4 font-display text-5xl leading-tight">{p.nome}</h1>

        {showPrice && (
          <div className="mt-10">
            {economia(p) > 0 && (
              <p className="text-3xl text-muted line-through">{brl(p.preco_normal)}</p>
            )}
            <p className={`font-display text-8xl ${promo ? "text-gold" : ""}`}>
              {brl(precoLiveDe(p))}
            </p>
          </div>
        )}

        <p className="mt-10 text-xl tracking-[0.2em] uppercase text-muted">
          {p.estoque > 0 ? (
            <>
              Últimas <span className={`font-display text-4xl ${p.estoque <= 5 ? "text-danger" : "text-ink"}`}>{p.estoque}</span> peças
            </>
          ) : (
            <span className="text-danger">Esgotado</span>
          )}
        </p>
      </div>
    </main>
  );
}
