import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(supabaseConfigured);

  const carregarPerfil = useCallback(async (id, email) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('username, role, is_active')
      .eq('id', id)
      .single();
    if (error) throw error;
    if (!data.is_active) throw new Error('Sua conta está bloqueada. Peça ao administrador para liberar o acesso.');
    setUser({ id, nome: data.username || email, email, role: data.role });
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return undefined;

    let ativo = true;
    async function iniciar() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Não foi possível recuperar a sessão do Supabase.', error);
      } else if (data.session) {
        try {
          await carregarPerfil(data.session.user.id, data.session.user.email);
        } catch (perfilError) {
          console.error('Não foi possível carregar o perfil do usuário.', perfilError);
          await supabase.auth.signOut();
        }
      }
      if (ativo) setLoading(false);
    }

    iniciar();
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        setLoading(false);
        return;
      }
      queueMicrotask(() => {
        carregarPerfil(session.user.id, session.user.email).catch((error) => {
          console.error('Não foi possível carregar o perfil do usuário.', error);
          supabase.auth.signOut();
        });
      });
    });

    return () => {
      ativo = false;
      subscription.subscription.unsubscribe();
    };
  }, [carregarPerfil]);

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email).trim(),
      password,
    });
    if (error) return error.message;
    try {
      await carregarPerfil(data.user.id, data.user.email);
      return '';
    } catch (profileError) {
      await supabase.auth.signOut();
      if (profileError.code === 'PGRST116') {
        return 'Seu usuário ainda não possui um perfil no banco. Peça ao administrador para configurá-lo.';
      }
      return `Não foi possível carregar seu perfil: ${profileError.message}`;
    }
  }, [carregarPerfil]);

  const registrar = useCallback(async ({ email, nome, cpf, telefone, usuario, senha }) => {
    const { data, error } = await supabase.auth.signUp({
      email: String(email).trim(),
      password: senha,
      options: {
        data: {
          display_name: String(nome).trim(),
          cpf: String(cpf).replace(/\D/g, ''),
          phone: String(telefone).replace(/\D/g, ''),
          username: String(usuario).trim().toLowerCase(),
        },
      },
    });
    if (error) return { error: error.message };
    return { error: '', precisaConfirmarEmail: !data.session };
  }, []);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
  }, []);

  const valor = useMemo(
    () => ({ user, loading, login, registrar, logout }),
    [user, loading, login, registrar, logout],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ficar dentro de AuthProvider');
  return ctx;
}
