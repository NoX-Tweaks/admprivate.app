import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';

const LoginScreen = lazy(() => import('./components/LoginScreen').then((module) => ({ default: module.LoginScreen })));
const EmailConfirmationScreen = lazy(() => import('./components/EmailConfirmationScreen').then((module) => ({ default: module.EmailConfirmationScreen })));
const AgendaScreen = lazy(() => import('./components/AgendaScreen').then((module) => ({ default: module.AgendaScreen })));

function isEmailConfirmationCallback() {
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.slice(1));
  const confirmationTypes = ['signup', 'email_change'];

  return url.searchParams.has('email-confirmation')
    || url.searchParams.has('code')
    || url.searchParams.has('error')
    || url.pathname === '/confirm-email'
    || hashParams.has('access_token')
    || hashParams.has('error')
    || confirmationTypes.includes(url.searchParams.get('type'))
    || confirmationTypes.includes(hashParams.get('type'));
}

function Sessao() {
  const { user, loading } = useAuth();
  if (isEmailConfirmationCallback()) return <EmailConfirmationScreen />;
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
