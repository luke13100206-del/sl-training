// Edge Function: admin-users
// Executa operações que exigem a service_role key (criar login de aluno, redefinir senha,
// ativar/desativar, excluir). A chave NUNCA vai para o navegador.
// Só administradores ativos podem chamar.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const DOMAIN = 'alunos.sltraining.app';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const caller = createClient(url, anon, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return json({ error: 'Não autenticado.' }, 401);

    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: me } = await admin.from('profiles').select('role,active').eq('id', user.id).maybeSingle();
    if (!me || me.role !== 'admin' || !me.active) return json({ error: 'Acesso negado.' }, 403);

    const body = await req.json();

    switch (body.action) {
      case 'create_student': {
        const username = String(body.username ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const s = body.student ?? {};
        if (!/^[a-z0-9._-]{3,30}$/.test(username))
          return json({ error: 'Usuário inválido (3–30 caracteres: letras minúsculas, números, ponto, hífen ou _).' }, 400);
        if (password.length < 8) return json({ error: 'A senha deve ter ao menos 8 caracteres.' }, 400);
        if (!String(s.full_name ?? '').trim()) return json({ error: 'Nome é obrigatório.' }, 400);

        const { data: exists } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
        if (exists) return json({ error: 'Esse usuário já existe.' }, 409);

        const { data: created, error: e1 } = await admin.auth.admin.createUser({
          email: `${username}@${DOMAIN}`,
          password,
          email_confirm: true,
        });
        if (e1 || !created.user) return json({ error: e1?.message ?? 'Falha ao criar usuário.' }, 400);
        const uid = created.user.id;

        const { error: e2 } = await admin.from('profiles').insert({
          id: uid, role: 'student', full_name: s.full_name.trim(), username, active: s.active !== false,
        });
        if (e2) { await admin.auth.admin.deleteUser(uid); return json({ error: e2.message }, 400); }

        const { data: st, error: e3 } = await admin.from('students').insert({
          user_id: uid,
          full_name: s.full_name.trim(),
          photo_url: s.photo_url ?? null,
          age: s.age ?? null,
          sex: s.sex ?? null,
          weight_kg: s.weight_kg ?? null,
          height_cm: s.height_cm ?? null,
          goal: s.goal ?? null,
          start_date: s.start_date ?? null,
          notes: s.notes ?? null,
          active: s.active !== false,
        }).select().single();
        if (e3) { await admin.auth.admin.deleteUser(uid); return json({ error: e3.message }, 400); }

        if (s.active === false) await admin.auth.admin.updateUserById(uid, { ban_duration: '876000h' });
        return json({ student: st });
      }

      case 'reset_password': {
        const password = String(body.password ?? '');
        if (password.length < 8) return json({ error: 'A senha deve ter ao menos 8 caracteres.' }, 400);
        const { error } = await admin.auth.admin.updateUserById(String(body.user_id), { password });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case 'set_active': {
        const uid = String(body.user_id);
        const active = Boolean(body.active);
        const { error } = await admin.auth.admin.updateUserById(uid, { ban_duration: active ? 'none' : '876000h' });
        if (error) return json({ error: error.message }, 400);
        await admin.from('profiles').update({ active }).eq('id', uid);
        await admin.from('students').update({ active }).eq('user_id', uid);
        return json({ ok: true });
      }

      case 'delete_student': {
        const uid = String(body.user_id);
        if (uid === user.id) return json({ error: 'Você não pode excluir a si mesmo.' }, 400);
        // FK em cascata remove profile, student, fichas, sessões e registros
        const { error } = await admin.auth.admin.deleteUser(uid);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      default:
        return json({ error: 'Ação desconhecida.' }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro interno.' }, 500);
  }
});
