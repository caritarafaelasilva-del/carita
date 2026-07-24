"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/produtos", label: "Produtos" },
  { href: "/importar", label: "Importar" },
  { href: "/fila", label: "Fila" },
  { href: "/favoritos", label: "Favoritos" },
];

const LIVE_LINKS = [
  { href: "/apresentador", label: "Apresentador" },
  { href: "/live", label: "Tela da Live" },
];

export function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const item = (href: string, label: string, accent = false) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        target={accent ? "_blank" : undefined}
        className={`block px-6 py-2.5 text-[13px] transition-colors ${
          active ? "bg-paper font-medium text-ink" : "text-muted hover:text-ink"
        } ${accent ? "text-gold hover:text-gold/80" : ""}`}
      >
        {label}
      </Link>
    );
  };
  return (
    <nav className="flex-1 py-5">
      {LINKS.map((l) => item(l.href, l.label))}
      {isAdmin && item("/usuarios", "Usuários")}
      <p className="mt-6 mb-1 px-6 text-[10px] font-medium tracking-[0.3em] uppercase text-muted">
        Ao vivo
      </p>
      {LIVE_LINKS.map((l) => item(l.href, l.label, true))}
    </nav>
  );
}

export function UserActions({ userId }: { userId: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);

  async function changePassword() {
    const atual = prompt("Senha atual:");
    if (atual === null) return;
    const nova = prompt("Nova senha (mínimo 6 caracteres):");
    if (nova === null) return;
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nova, current_password: atual }),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? "Senha alterada." : d.error ?? "Erro ao alterar senha");
    setTimeout(() => setMsg(null), 4000);
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-1.5">
      <button
        className="cursor-pointer text-[11px] tracking-[0.15em] uppercase text-muted underline-offset-4 hover:underline"
        onClick={changePassword}
      >
        Trocar minha senha
      </button>
      <button
        className="cursor-pointer text-[11px] tracking-[0.15em] uppercase text-muted underline-offset-4 hover:underline"
        onClick={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          router.push("/login");
          router.refresh();
        }}
      >
        Sair
      </button>
      {msg && <p className="text-xs text-gold">{msg}</p>}
    </div>
  );
}
