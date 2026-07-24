"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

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

export function NavLinks() {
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
      <p className="mt-6 mb-1 px-6 text-[10px] font-medium tracking-[0.3em] uppercase text-muted">
        Ao vivo
      </p>
      {LIVE_LINKS.map((l) => item(l.href, l.label, true))}
    </nav>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      className="mt-3 cursor-pointer text-[11px] tracking-[0.15em] uppercase text-muted underline-offset-4 hover:underline"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}
