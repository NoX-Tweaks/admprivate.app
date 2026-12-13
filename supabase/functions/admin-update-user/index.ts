import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function cpfValido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const calcularDigito = (base: string, pesoInicial: number) => {
    const soma = base
      .split('')
      .reduce((total, digit, index) => total + Number(digit) * (pesoInicial - index), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calcularDigito(cpf.slice(0, 9), 10) === Number(cpf[9])
    && calcularDigito(cpf.slice(0, 10), 11) === Number(cpf[10]);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'A função não está configurada com as credenciais do Supabase.' }, 500);
  }

  const authorization = request.headers.get('Authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!authorization || !token) return jsonResponse({ error: 'Autenticação obrigatória.' }, 401);

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: adminProfile, error: adminError } = await adminClient
    .from('profiles')
    .select('role, is_active')
    .eq('id', authData.user.id)
    .maybeSingle();
  if (adminError) return jsonResponse({ error: 'Não foi possível verificar as permissões do administrador.' }, 500);
  if (!adminProfile || adminProfile.role !== 'admin' || !adminProfile.is_active) {
    return jsonResponse({ error: 'Somente administradores ativos podem alterar contas.' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse({ error: 'O corpo da solicitação deve ser um objeto JSON.' }, 400);
    }
    payload = body as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'O corpo da solicitação não contém JSON válido.' }, 400);
  }

  const id = typeof payload.id === 'string' ? payload.id : '';
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const username = typeof payload.username === 'string' ? payload.username.trim() : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.replace(/\D/g, '') : '';
  const cpfValue = payload.cpf == null ? null : String(payload.cpf).replace(/\D/g, '');
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!id || !name || name.length > 120) return jsonResponse({ error: 'Informe um usuário e nome válidos.' }, 400);
  if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(username)) {
    return jsonResponse({ error: 'Username deve ter de 3 a 30 caracteres e usar somente letras, números, espaços, ponto, hífen ou sublinhado.' }, 400);
  }
  if (!/^\d{10,15}$/.test(phone)) return jsonResponse({ error: 'Telefone inválido.' }, 400);
  if (cpfValue && !cpfValido(cpfValue)) return jsonResponse({ error: 'CPF inválido.' }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse({ error: 'E-mail inválido.' }, 400);
  if (password && (password.length < 8 || password.length > 128)) {
    return jsonResponse({ error: 'A senha deve ter entre 8 e 128 caracteres.' }, 400);
  }

  const { data: existing, error: existingError } = await adminClient
    .from('profiles')
    .select('username')
    .eq('id', id)
    .maybeSingle();
  if (existingError || !existing) return jsonResponse({ error: 'Usuário não encontrado.' }, 404);

  const authChanges: Record<string, unknown> = {
    email_confirm: true,
    user_metadata: { display_name: name, username, phone, ...(cpfValue ? { cpf: cpfValue } : {}) },
  };
  if (email) authChanges.email = email;
  if (password) authChanges.password = password;
  const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(id, authChanges);
  if (authUpdateError) return jsonResponse({ error: `Não foi possível alterar os dados de autenticação: ${authUpdateError.message}` }, 400);

  const { data: updated, error: profileError } = await adminClient
    .from('profiles')
    .update({
      nome: name,
      username,
      phone,
      ...(cpfValue ? { cpf: cpfValue } : {}),
    })
    .eq('id', id)
    .select('id, nome, cpf, username, phone, role, is_active, is_employee, is_operation')
    .single();
  if (profileError) return jsonResponse({ error: `Não foi possível atualizar o perfil: ${profileError.message}` }, 400);

  if (existing.username !== username) {
    await adminClient.from('appointments').update({ responsible: username }).eq('responsible', existing.username);
    await adminClient.from('weekly_schedule').update({ employee_name: username }).eq('employee_name', existing.username);
  }

  return jsonResponse({ user: updated }, 200);
});
