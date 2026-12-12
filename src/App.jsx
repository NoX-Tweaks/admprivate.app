import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';

const LoginScreen = lazy(() => import('./components/LoginScreen').then((module) => ({ default: module.LoginScreen })));
const AgendaScreen = lazy(() => import('./components/AgendaScreen').then((module) => ({ default: module.AgendaScreen })));

function Sessao() {
  const { user, loading } = useAuth();
  if (loading) return <main className="login-pagina"><p>Conectando ao Supabase…</p></main>;
  if (!user) return <LoginScreen />;
  if (user.role === 'admin') return <AgendaScreen modo="crud" />;
  return <AgendaScreen modo="leitura" />;
}

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<main className="login-pagina"><p>Carregando Base Gaming…</p></main>}>
        <Sessao />
      </Suspense>
    </AuthProvider>
  );
}
