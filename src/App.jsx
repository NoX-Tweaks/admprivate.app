import { AuthProvider, useAuth } from './auth/AuthContext';
import { LoginScreen } from './components/LoginScreen';
import { AgendaScreen } from './components/AgendaScreen';

function Sessao() {
  const { user } = useAuth();
  if (!user) return <LoginScreen />;
  if (user.role === 'admin') return <AgendaScreen modo="crud" />;
  return <AgendaScreen modo="leitura" />;
}

export default function App() {
  return (
    <AuthProvider>
      <Sessao />
    </AuthProvider>
  );
}
