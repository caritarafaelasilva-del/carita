"use client";

import { useRef, useState } from "react";
import type { ImportPreview } from "@/lib/importer";

export default function ImportarPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<{ inseridos: number; atualizados: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(apply: boolean) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/import${apply ? "?apply=1" : ""}`, { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Erro ao processar arquivo");
    } else {
      setPreview(data.preview);
      if (apply) setResult(data.result);
    }
    setBusy(false);
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const badge = (status: string) => {
    const map: Record<string, string> = {
      novo: "text-gold",
      atualizar: "text-ink",
      erro: "text-danger",
      duplicado: "text-muted",
    };
    return <span className={`text-[11px] tracking-[0.12em] uppercase ${map[status]}`}>{status}</span>;
  };

  return (
    <div>
      <h1 className="font-display text-3xl">Importar</h1>
      <p className="mt-1 text-sm text-muted">
        Exportação do Bling em CSV, XLSX ou Excel. Produtos existentes são atualizados pelo SKU; nada é apagado.
      </p>

      <div className="card mt-8 p-8">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="block text-sm file:mr-4 file:cursor-pointer file:border file:border-line file:bg-white file:px-4 file:py-2 file:text-xs file:tracking-[0.15em] file:uppercase"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPreview(null);
            setResult(null);
            setError(null);
          }}
        />
        <div className="mt-6 flex gap-3">
          <button className="btn-ghost" disabled={!file || busy} onClick={() => send(false)}>
            {busy && !result ? "Analisando…" : "Analisar arquivo"}
          </button>
          <button className="btn" disabled={!preview || busy || preview.total === 0 || !!result} onClick={() => send(true)}>
            Confirmar importação
          </button>
          {(preview || error) && (
            <button className="btn-ghost" onClick={reset}>Limpar</button>
          )}
        </div>
        {error && <p className="mt-4 text-sm text-danger">{error}</p>}
        {result && (
          <p className="mt-4 text-sm">
            Importação concluída: <span className="font-medium">{result.inseridos}</span> novos,{" "}
            <span className="font-medium">{result.atualizados}</span> atualizados.
          </p>
        )}
      </div>

      {preview && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-5">
            {[
              ["Linhas", preview.total],
              ["Novos", preview.novos],
              ["Atualizações", preview.atualizados],
              ["Erros", preview.erros],
              ["Duplicados", preview.duplicados],
            ].map(([label, value]) => (
              <div key={label} className="bg-white p-5">
                <p className="font-display text-2xl">{value}</p>
                <p className="mt-1 text-[11px] tracking-[0.12em] uppercase text-muted">{label}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-muted">
            Colunas reconhecidas: {preview.colunasReconhecidas.join(", ") || "nenhuma"}
            {preview.colunasIgnoradas.length > 0 && (
              <> · ignoradas: {preview.colunasIgnoradas.join(", ")}</>
            )}
          </p>

          <div className="card mt-4 max-h-[28rem] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-line text-left text-[11px] tracking-[0.15em] uppercase text-muted">
                  <th className="px-4 py-3 font-medium">Linha</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.linhas.map((l) => (
                  <tr key={l.linha}>
                    <td className="px-4 py-2 text-muted">{l.linha}</td>
                    <td className="px-4 py-2 font-mono text-xs">{l.sku || "—"}</td>
                    <td className="px-4 py-2">{l.nome || "—"}</td>
                    <td className="px-4 py-2">{badge(l.status)}</td>
                    <td className="px-4 py-2 text-muted">{l.erro ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
