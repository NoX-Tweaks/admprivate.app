import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { autenticar, sessaoValida } from './accounts';
import { apagar, gravar, ler } from '../lib/storage';

const CHAVE = 'lh_sessao';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const salva = ler(CHAVE, null);
    return sessaoValida(salva) ? salva : null;
  });

  const login = useCallback((usuario, senha) => {
    const sessao = autenticar(usuario, senha);
    if (!sessao) return 'Usuário ou senha incorretos.';
    gravar(CHAVE, sessao);
    setUser(sessao);
    return '';
  }, []);

  const logout = useCallback(() => {
    apagar(CHAVE);
    setUser(null);
  }, []);

  const valor = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ficar dentro de AuthProvider');
  return ctx;
}
