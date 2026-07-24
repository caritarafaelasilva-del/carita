"use client";

import { useCallback, useEffect, useState } from "react";
import { ROLES, ROLE_LABELS } from "@/lib/roles";

type User = { id: number; username: string; name: string; role: string; created_at: string };

export default function UsuariosPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [denied, setDenied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/users");
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    if (res.ok) setUsers((await res.json()).users);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function resetPassword(u: User) {
    const nova = prompt(`Nova senha para ${u.username} (mínimo 6 caracteres):`);
    if (nova === null) return;
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nova }),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Senha de ${u.username} redefinida.` : d.error ?? "Erro");
  }

  async function remove(u: User) {
    if (!confirm(`Excluir o usuário ${u.username} (${u.name})?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setMsg(d.error ?? "Erro ao excluir");
    load();
  }

  if (denied) {
    return (
      <div>
        <h1 className="font-display text-3xl">Usuários</h1>
        <p className="mt-4 text-sm text-muted">
          Apenas administradores podem gerenciar usuários.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl">Usuários</h1>
          <p className="mt-1 text-sm text-muted">
            Logins da equipe e seus perfis de acesso
          </p>
        </div>
        <button className="btn" onClick={() => setCreating(true)}>Novo usuário</button>
      </div>

      {msg && <p className="mt-4 text-sm text-gold">{msg}</p>}

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] tracking-[0.15em] uppercase text-muted">
              <th className="px-4 py-3 font-medium">Usuário</th>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Perfil</th>
              <th className="px-4 py-3 font-medium">Criado em</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2.5 font-mono text-xs">{u.username}</td>
                <td className="px-4 py-2.5">{u.name}</td>
                <td className="px-4 py-2.5">{ROLE_LABELS[u.role] ?? u.role}</td>
                <td className="px-4 py-2.5 text-muted">
                  {new Date(u.created_at).toLocaleDateString("pt-BR")}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-2">
                    <button className="btn-ghost !px-3 !py-1" onClick={() => setEditing(u)}>
                      Editar
                    </button>
                    <button className="btn-ghost !px-3 !py-1" onClick={() => resetPassword(u)}>
                      Redefinir senha
                    </button>
                    <button
                      className="cursor-pointer px-2 text-muted hover:text-danger"
                      title="Excluir"
                      onClick={() => remove(u)}
                    >
                      ×
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-muted">
        Perfis: Administrador (tudo, inclusive usuários) · Operador (live e catálogo) ·
        Separação · Financeiro · Visualização. O controle fino por tela chega na Fase 2.
      </p>

      {(creating || editing) && (
        <UserModal
          user={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={(m) => {
            setCreating(false);
            setEditing(null);
            setMsg(m);
            load();
          }}
        />
      )}
    </div>
  );
}

function UserModal({
  user,
  onClose,
  onSaved,
}: {
  user: User | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    username: user?.username ?? "",
    name: user?.name ?? "",
    role: user?.role ?? "operador",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    const res = user
      ? await fetch(`/api/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name, role: form.role }),
        })
      : await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
    if (res.ok) onSaved(user ? "Usuário atualizado." : "Usuário criado.");
    else {
      setError((await res.json().catch(() => ({}))).error ?? "Erro ao salvar");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-6" onClick={onClose}>
      <div className="w-full max-w-md bg-white p-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-2xl">{user ? "Editar usuário" : "Novo usuário"}</h2>
        <div className="mt-6 space-y-4">
          <div>
            <label className="label">Usuário (login)</label>
            <input
              className="input"
              value={form.username}
              disabled={!!user}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              autoFocus={!user}
            />
          </div>
          <div>
            <label className="label">Nome</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Perfil</label>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          {!user && (
            <div>
              <label className="label">Senha (mínimo 6 caracteres)</label>
              <input
                className="input"
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
          )}
        </div>
        {error && <p className="mt-4 text-sm text-danger">{error}</p>}
        <div className="mt-8 flex justify-end gap-3">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn" onClick={save} disabled={saving}>
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}
