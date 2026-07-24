# Marieta Live OS

Sistema operacional de lives de vendas da Marieta Semijoias — Fase 1 (MVP) do PRD.

## Como rodar

```bash
npm run dev
```

Abra <http://localhost:3000>. Primeiro acesso: usuário `admin`, senha `marieta123`
(troque depois — os usuários ficam na tabela `users` do banco `data/marieta.db`).

Para produção local: `npm run build` e `npm start`.

## O que está pronto (Fase 1)

- **Login** com sessão por cookie (30 dias) e perfis de usuário
- **Importador CSV/XLSX** (exportação do Bling): analisa antes de gravar, mostra
  erros, duplicados, novos × atualizações; atualiza pelo SKU sem apagar nada;
  entende preço brasileiro ("129,90") e cabeçalhos com acento
- **Produtos**: pesquisa instantânea por SKU, código, nome, categoria, coleção,
  cor, material, tag, fornecedor e por preço (digite `99` → produtos de R$ 99,xx);
  cadastro/edição manual; estrela de favorito
- **Fila de apresentação**: adicionar por SKU, arrastar para reordenar, subir/
  descer, duplicar, remover; marca o item "no ar agora"
- **Favoritos**: listas nomeadas (ex.: "Live quarta") e botão **Usar como fila**
- **Painel do Apresentador** (`/apresentador`): campo gigante, SKU + ENTER
- **Tela da Live** (`/live`): layout limpo para a câmera — foto, código, nome,
  preço antigo riscado, preço live, contador "Últimas N peças", promoção
  relâmpago com cronômetro, tela preta. Atualiza em tempo real (SSE)
- **Alteração de preço live** durante a transmissão sem tocar no preço original
- **Histórico** de apresentações por SKU e **Dashboard** com visão geral

## Atalhos do apresentador

| Tecla | Ação |
| --- | --- |
| ENTER | Mostrar SKU digitado (campo vazio: próximo da fila) |
| ESC | Limpar tela |
| → / ← | Próximo / anterior da fila |
| F1 | Promoção relâmpago liga/desliga |
| F5 | Tela preta liga/desliga |
| F6 | Cronômetro (30 → 60 → 90 → 120s) |
| F7 / F8 | Ocultar / mostrar preço |
| Ctrl+F | Focar no campo de SKU |
| Ctrl+P | Alterar preço live do produto no ar |

## Operação típica de uma live

1. Importe a planilha do Bling em **Importar** (use `exemplo-importacao.csv` para testar).
2. Monte a **Fila** (ou selecione uma lista em **Favoritos** → *Usar como fila*).
3. No tablet, abra **/apresentador**; no computador ligado à câmera, abra **/live**.
4. Digite SKU + ENTER. A tela da câmera muda instantaneamente.

## Arquitetura

- **Next.js 16** (App Router, Turbopack) + TypeScript + Tailwind 4
- **Banco:** Postgres, com dois drivers pela mesma camada (`src/lib/db.ts`):
  - produção (Vercel): `DATABASE_URL` → **Supabase** via `pg`
  - desenvolvimento: sem `DATABASE_URL` → **PGlite** (Postgres em WASM) em
    `data/pgdata`, sem instalar nada
  - o schema é criado automaticamente no primeiro acesso (`src/lib/schema.ts`)
- **Tempo real:** as telas fazem polling leve de `GET /api/live/state?since=N`
  a cada 500 ms — resposta mínima quando nada mudou; compatível com serverless.
- **Autenticação:** hash scrypt + sessão em banco; `src/proxy.ts` bloqueia rotas
  sem cookie.
- Preços são armazenados em **centavos** (inteiro).

## Publicação

Guia completo em [DEPLOY.md](DEPLOY.md) — Supabase + Vercel + DNS no registro.br
para `www.sistema.marietasemijoias.com.br`.

## Próximas fases (PRD)

Fase 2: reservas, carrinho por cliente, separação, impressão, relatórios.
Fase 3: API Bling, estoque sincronizado, WhatsApp, leitura de comentários.
Fase 4: sugestões inteligentes e painel analítico.
