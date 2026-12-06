# SL TRAINING

Aplicativo web de fichas de musculação e acompanhamento de evolução (administrador + alunos).

**Stack:** React 18 + TypeScript + Vite + Tailwind CSS · Supabase (Postgres, Auth, Storage, Edge Functions, RLS) · Recharts.

> ⚠️ Este código foi escrito sem acesso à internet, então **ainda não foi instalado, compilado nem testado**. Rode `npm install && npm run typecheck` primeiro; se aparecer algum erro de tipo, é pequeno e localizado.

---

## 1. Criar o projeto no Supabase

1. Crie uma conta em https://supabase.com e um novo projeto (guarde a senha do banco).
2. **Authentication → Providers → Email**: mantenha "Email" ligado e **desligue "Allow new users to sign up"** (cadastros só pelo administrador). Pode desligar também "Confirm email".
3. **SQL Editor → New query**: cole o conteúdo de `supabase/migrations/001_schema.sql` e clique **Run**.
   Isso cria tabelas, triggers de auditoria, políticas RLS e o bucket de armazenamento `media`.
4. **Project Settings → API**: copie *Project URL* e a chave *anon public*.

## 2. Criar o administrador

1. **Authentication → Users → Add user → Create new user**: informe seu e-mail e senha (marque "Auto Confirm User").
2. Copie o UUID do usuário criado e rode no SQL Editor:

```sql
insert into public.profiles (id, role, full_name, username)
values ('COLE-O-UUID-AQUI', 'admin', 'Seu Nome', 'admin');
```

O administrador entra no app com o **e-mail** e a senha. Os alunos entram com **usuário** e senha (o app converte o usuário em um e-mail interno `usuario@alunos.sltraining.app`; o aluno nunca precisa de e-mail real).

## 3. Publicar a Edge Function (cria logins de alunos com segurança)

A criação de usuários exige a `service_role key`, que **nunca** pode ir para o navegador. Por isso existe a função `supabase/functions/admin-users`.

```bash
npm i -g supabase            # ou: npx supabase ...
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy admin-users
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já são injetadas automaticamente pelo Supabase. A função só aceita chamadas de administradores ativos.

## 4. Rodar localmente

```bash
cp .env.example .env     # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm install
npm run typecheck
npm run dev
```

## 5. Publicar o site

Vercel ou Netlify (já incluem `vercel.json` e `public/_redirects` para as rotas do app):

- Build command: `npm run build` · Output: `dist`
- Variáveis de ambiente: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`

## 6. Primeiro uso

1. Entre como administrador → **Configurações** → envie a **logo original da SL Suplementos** (não incluí nenhuma logo; enquanto não houver upload, o app mostra apenas o nome em texto).
2. **Exercícios**: cadastre a biblioteca (foto, vídeo enviado ou link de YouTube/Vimeo).
3. **Alunos → Novo aluno**: preencha dados, usuário e senha inicial.
4. Abra o aluno → **Fichas de treino → Nova ficha** → monte cada dia da semana.
5. Passe usuário/senha ao aluno. Ele acessa pelo celular na mesma URL.

---

## Como a segurança funciona

- **RLS em todas as tabelas.** Aluno só lê a própria ficha e só lê/grava os próprios registros (`my_student_id()`); só administradores ativos escrevem em fichas, exercícios e alunos.
- **Aluno desativado** perde o acesso imediatamente (banido no Auth + `active=false` + RLS).
- **Registros de carga não podem ser apagados pelo aluno.** Qualquer alteração de carga/reps é gravada pelo trigger `audit_set_log` na tabela `set_log_audit` (valor antigo → novo, data) e marcada como "editado" no histórico e para o administrador.
- **Senhas** ficam apenas no Supabase Auth (hash bcrypt); nada em texto puro.
- **Mídia**: o bucket `media` é público para leitura (necessário para exibir fotos/vídeos), com nomes aleatórios (UUID); só administradores podem enviar/alterar/excluir. Limite de 50 MB por arquivo (limite do plano gratuito do Supabase).

## Mapa das funcionalidades

| Requisito | Onde |
|---|---|
| Dashboard (totais, fichas, últimos registros) | `pages/admin/Dashboard.tsx` |
| Cadastro/edição/exclusão/ativação/senha de alunos | `Students`, `StudentDetail`, `StudentForm`, função `admin-users` |
| Construtor de fichas (dias da semana, Treino A–E, adicionar/remover/duplicar/reordenar, copiar dia) | `pages/admin/PlanBuilder.tsx` |
| Biblioteca e exercícios manuais, foto/vídeo (upload ou link) | `Exercises`, `ExerciseForm`, `MediaField` |
| Aluno: início, treino do dia, semana, cards com vídeo | `pages/student/*` |
| Registro de carga/reps por série, última carga como referência | `DayWorkout.tsx` |
| Gráficos de evolução, frequência, comparativo entre treinos | `components/EvolutionPanel.tsx` |
| Registros de todos os alunos | `pages/admin/Evolution.tsx` ("Todos os alunos") |
| Logo, nome do app, contato, usuários, backup JSON | `pages/admin/SettingsPage.tsx` |
| Navegação inferior no celular | `components/StudentLayout.tsx` |

## Observações

- Os dias da ficha usam `weekday` 0 = segunda … 6 = domingo.
- Ao editar uma ficha, os IDs dos exercícios são preservados, então o histórico do aluno continua ligado a eles. Se um exercício for removido da ficha, os registros antigos permanecem (pelo nome do exercício).
- O backup baixa os dados em JSON; **não há restauração automática** nesta versão. Para restaurar, use o SQL Editor ou peça uma rotina de importação.
- Não há recuperação de senha por e-mail (alunos não têm e-mail real); o administrador redefine a senha em *Aluno → Senha*.
