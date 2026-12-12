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
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'A função não está configurada com as credenciais do Supabase.' }, 500);
  }

  const authorization = request.headers.get('Authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!authorization || !token) {
    return jsonResponse({ error: 'Autenticação obrigatória.' }, 401);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) {
    return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('role, is_active')
    .eq('id', authData.user.id)
    .maybeSingle();
  if (profileError) {
    return jsonResponse({ error: 'Não foi possível verificar as permissões do administrador.' }, 500);
  }
  if (!profile || profile.role !== 'admin' || !profile.is_active) {
    return jsonResponse({ error: 'Somente administradores ativos podem criar contas.' }, 403);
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

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const username = typeof payload.username === 'string' ? payload.username.trim().toLowerCase() : '';
  const cpf = typeof payload.cpf === 'string' ? payload.cpf.replace(/\D/g, '') : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.replace(/\D/g, '') : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!name || name.length > 120) {
    return jsonResponse({ error: 'Informe um nome com até 120 caracteres.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Informe um e-mail válido.' }, 400);
  }
  if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
    return jsonResponse({ error: 'Username deve ter de 3 a 30 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.' }, 400);
  }
  if (!cpfValido(cpf)) {
    return jsonResponse({ error: 'Informe um CPF válido.' }, 400);
  }
  if (!/^\d{10,15}$/.test(phone)) {
    return jsonResponse({ error: 'Telefone deve conter DDD e de 10 a 15 dígitos.' }, 400);
  }
  if (password.length < 8 || password.length > 128) {
    return jsonResponse({ error: 'A senha deve ter entre 8 e 128 caracteres.' }, 400);
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: name,
      cpf,
      phone,
      username,
    },
  });
  if (createError) {
    return jsonResponse({ error: `Não foi possível criar a conta: ${createError.message}` }, 400);
  }
  if (!created.user) {
    return jsonResponse({ error: 'O Supabase não retornou o usuário criado.' }, 500);
  }

  return jsonResponse({
    user: {
      id: created.user.id,
      username,
      phone,
      role: 'user',
      is_active: true,
      is_employee: false,
      is_operation: false,
    },
  }, 201);
});
