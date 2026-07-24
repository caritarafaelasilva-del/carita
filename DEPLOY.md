# Publicar em www.sistema.marietasemijoias.com.br

Roteiro completo: Supabase (banco) → Vercel (hospedagem) → registro.br (DNS).
Tempo estimado: 30–40 minutos. Tudo pode ser feito no plano gratuito para começar.

---

## 1. Supabase — banco de dados

1. Acesse <https://supabase.com> e crie uma conta (pode entrar com GitHub).
2. **New project**:
   - Nome: `marieta-live-os`
   - Database password: crie uma senha forte e **guarde**
   - Region: **South America (São Paulo)** — importante para latência
3. Com o projeto criado, vá em **Connect** (botão no topo) → aba
   **Connection string** → **Transaction pooler**. Copie a URL, algo como:

   ```
   postgresql://postgres.abcdefghij:[YOUR-PASSWORD]@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
   ```

   Troque `[YOUR-PASSWORD]` pela senha do passo 2. Essa é a sua `DATABASE_URL`.

> As tabelas são criadas automaticamente pelo sistema no primeiro acesso —
> não precisa rodar SQL nenhum.

> **Atenção (plano gratuito):** o Supabase pausa projetos sem uso por ~7 dias.
> Se o sistema ficar dias sem ser aberto, o primeiro acesso pode falhar até você
> reativar o projeto no painel. Para operação séria de loja, considere o plano
> pago do Supabase (US$ 25/mês) que não pausa.

## 2. GitHub — subir o código

A Vercel publica a partir de um repositório.

1. Crie uma conta em <https://github.com> (se não tiver).
2. Crie um repositório **privado** chamado `marieta-live-os`.
3. Na pasta do projeto, rode (o GitHub mostra esses mesmos comandos ao criar o repo):

   ```
   git remote add origin https://github.com/SEU-USUARIO/marieta-live-os.git
   git add -A
   git commit -m "Marieta Live OS"
   git push -u origin main
   ```

## 3. Vercel — hospedagem

1. Acesse <https://vercel.com> e entre **com a conta do GitHub**.
2. **Add New → Project** → importe o repositório `marieta-live-os`.
3. Antes de clicar em Deploy, abra **Environment Variables** e adicione:
   - Name: `DATABASE_URL`
   - Value: a connection string do passo 1 (com a senha no lugar)
4. Clique em **Deploy** e aguarde (~2 min). Teste a URL temporária
   (`marieta-live-os-xxxx.vercel.app`): faça login com `admin` / `marieta123`.
5. Recomendado: em **Settings → Functions → Function Region**, escolha
   **São Paulo (gru1)** para ficar perto do banco.

## 4. Domínio — Vercel + registro.br

1. Na Vercel: **Settings → Domains → Add**:
   - `www.sistema.marietasemijoias.com.br`
   - e também `sistema.marietasemijoias.com.br` (marque para redirecionar ao www)
2. A Vercel vai mostrar o registro DNS necessário — normalmente um **CNAME**
   apontando para `cname.vercel-dns.com` (use exatamente o valor que ela mostrar).
3. No **registro.br**: entre na conta, abra o domínio `marietasemijoias.com.br`
   → **DNS → Editar zona → Nova entrada** (modo avançado) e crie:

   | Nome | Tipo | Dados |
   | --- | --- | --- |
   | `www.sistema` | CNAME | `cname.vercel-dns.com.` |
   | `sistema` | CNAME | `cname.vercel-dns.com.` |

   Salve. A propagação leva de minutos a algumas horas.
4. De volta à Vercel, a tela de Domains vai marcar os domínios como **Valid**
   e emitir o certificado HTTPS sozinha.

Pronto: `https://www.sistema.marietasemijoias.com.br` no ar.

## 5. Primeiro acesso em produção

1. Entre com `admin` / `marieta123`.
2. **Troque a senha** (por ora: peça para o desenvolvedor, ou crie um novo
   usuário direto na tabela `users` do Supabase — tela de gestão de usuários
   está no roadmap da Fase 2).
3. Importe a planilha do Bling em **Importar**.

## Como o código decide o banco

- Com `DATABASE_URL` definida (Vercel) → Postgres do Supabase.
- Sem `DATABASE_URL` (sua máquina) → Postgres local embutido (PGlite) em
  `data/pgdata`, sem instalar nada.

Os dados de desenvolvimento local **não** vão para produção; em produção
importe a planilha de novo.

## Atualizações futuras

Qualquer `git push` para `main` gera deploy automático na Vercel.
