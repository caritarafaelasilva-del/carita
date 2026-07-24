"use client";

import { useEffect, useState } from "react";
import type { LivePayload } from "./live";

// Polling leve: GET /api/live/state?since=N devolve {changed:false} quando nada
// mudou (uma consulta de 1 linha). Funciona em serverless, onde SSE longo cai.
export function useLiveState(intervalMs = 500) {
  const [state, setState] = useState<LivePayload | null>(null);

  useEffect(() => {
    let stopped = false;
    let version = -1;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      try {
        const res = await fetch(`/api/live/state?since=${version}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.changed) {
            version = data.state.version;
            setState(data.state);
          } else if (typeof data.version === "number") {
            version = data.version;
          }
        }
      } catch {
        // rede indisponível; tenta de novo no próximo tick
      }
      if (!stopped) timer = setTimeout(tick, intervalMs);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [intervalMs]);

  return [state, setState] as const;
}
