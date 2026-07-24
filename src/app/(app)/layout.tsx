import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { UserActions, NavLinks } from "./nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-white">
        <div className="border-b border-line px-6 py-7">
          <Link href="/" className="block">
            <span className="font-display text-2xl tracking-wide">Marieta</span>
            <span className="mt-1 block text-[10px] font-medium tracking-[0.3em] uppercase text-muted">
              Live OS
            </span>
          </Link>
        </div>
        <NavLinks isAdmin={user.role === "administrador"} />
        <div className="border-t border-line px-6 py-5">
          <p className="text-sm">{user.name}</p>
          <p className="text-[11px] tracking-[0.15em] uppercase text-muted">
            {ROLE_LABELS[user.role] ?? user.role}
          </p>
          <UserActions userId={user.id} />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-10 py-9">{children}</main>
    </div>
  );
}
