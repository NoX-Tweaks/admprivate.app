import { useState } from 'react';
import { LogIn, UserRoundPlus } from 'lucide-react';
import * as Tabs from '@radix-ui/react-tabs';
import { useAuth } from '../auth/AuthContext';
import { supabaseConfigured } from '../lib/supabase';
import logoBase from '../../logobase.png';

function formatarCpf(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

function cpfValido(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const calcularDigito = (base, pesoInicial) => {
    const soma = base
      .split('')
      .reduce((total, digit, index) => total + Number(digit) * (pesoInicial - index), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return calcularDigito(digits.slice(0, 9), 10) === Number(digits[9])
    && calcularDigito(digits.slice(0, 10), 11) === Number(digits[10]);
}

export function LoginScreen() {
  const { login, registrar } = useAuth();
  const [aba, setAba] = useState('entrar');
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);

  function trocarAba(novaAba) {
    setAba(novaAba);
    setErro('');
    setSucesso('');
  }

  async function enviar(event) {
    event.preventDefault();
    setErro('');
    setSucesso('');
    if (!email.trim() || !senha) {
      setErro('Informe e-mail e senha.');
      return;
    }
    setEnviando(true);
    try {
      setErro(await login(email, senha));
    } catch (error) {
      setErro(`Não foi possível entrar: ${error.message}`);
    } finally {
      setEnviando(false);
    }
  }

  async function criarConta(event) {
    event.preventDefault();
    setErro('');
    setSucesso('');

    if (!nome.trim() || !email.trim() || !cpfValido(cpf) || !telefone.trim() || !usuario.trim() || !senha) {
      setErro('Preencha todos os campos e confira o CPF e o telefone.');
      return;
    }
    const telefoneLimpo = telefone.replace(/\D/g, '');
    if (telefoneLimpo.length < 10 || telefoneLimpo.length > 15) {
      setErro('Informe um telefone válido, com DDD.');
      return;
    }
    if (!/^[a-z0-9_.-]{3,30}$/i.test(usuario.trim())) {
      setErro('O usuário deve ter de 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.');
      return;
    }
    if (senha.length < 8) {
      setErro('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (senha !== confirmacao) {
      setErro('As senhas não conferem.');
      return;
    }

    setEnviando(true);
    try {
      const resultado = await registrar({ email, nome, cpf, telefone, usuario, senha });
      if (resultado.error) {
        setErro(`Não foi possível criar a conta: ${resultado.error}`);
      } else if (resultado.precisaConfirmarEmail) {
        setSucesso('Conta criada. Verifique seu e-mail para confirmar o cadastro antes de entrar.');
      } else {
        setSucesso('Conta criada com sucesso.');
      }
    } catch (error) {
      setErro(`Não foi possível criar a conta: ${error.message}`);
    } finally {
      setEnviando(false);
    }
  }

  const campoEmail = (
    <label className="campo">
      E-mail
      <input
        name="email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck="false"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
    </label>
  );
  const campoSenha = (
    <label className="campo">
      Senha
      <input
        name="senha"
        type="password"
        autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
        minLength={aba === 'registro' ? 8 : undefined}
        value={senha}
        onChange={(event) => setSenha(event.target.value)}
        required
      />
    </label>
  );
  const mensagemConfiguracao = import.meta.env.DEV
    ? 'Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (ou VITE_SUPABASE_ANON_KEY) no arquivo .env.local e reinicie o servidor.'
    : 'Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (ou VITE_SUPABASE_ANON_KEY) em Settings → Environment Variables na Vercel e faça um novo deploy.';

  return (
    <main className="login-pagina">
      <div className="login-abstract" aria-hidden="true">
        <span className="login-forma-losango" />
        <span className="login-forma-ponto" />
      </div>
      <form className="login-card" onSubmit={aba === 'entrar' ? enviar : criarConta}>
        <div className="marca-bloco">
          <span className="marca login-marca" aria-hidden="true">
            <img src={logoBase} alt="" />
          </span>
          <div>
            <h1>Base Gaming</h1>
            <p>Gestão da sua operação gaming</p>
          </div>
        </div>

        <Tabs.Root className="auth-tabs" value={aba} onValueChange={trocarAba}>
          <Tabs.List className="auth-abas" aria-label="Acesso à Base Gaming">
            <Tabs.Trigger className="auth-aba" value="entrar" type="button">
              <LogIn size={17} aria-hidden="true" />
              Entrar
            </Tabs.Trigger>
            <Tabs.Trigger className="auth-aba" value="registro" type="button">
              <UserRoundPlus size={17} aria-hidden="true" />
              Criar conta
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content className="auth-tabpanel" value="entrar">
            <div className="auth-campos">
              {campoEmail}
              {campoSenha}
            </div>
          </Tabs.Content>
          <Tabs.Content className="auth-tabpanel" value="registro">
            <div className="auth-campos">
              {campoEmail}
              <label className="campo">
                Nome completo
                <input
                  name="nome"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  required
                />
              </label>
              <label className="campo">
                CPF
                <input
                  name="cpf"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(event) => setCpf(formatarCpf(event.target.value))}
                  required
                />
              </label>
              <label className="campo">
                Telefone
                <input
                  name="telefone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={20}
                  placeholder="(00) 00000-0000"
                  value={telefone}
                  onChange={(event) => setTelefone(event.target.value)}
                  required
                />
              </label>
              <label className="campo">
                Usuário
                <input
                  name="usuario"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  maxLength={30}
                  value={usuario}
                  onChange={(event) => setUsuario(event.target.value)}
                  required
                />
              </label>
              {campoSenha}
              <label className="campo">
                Confirmar senha
                <input
                  name="confirmacao"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmacao}
                  onChange={(event) => setConfirmacao(event.target.value)}
                  required
                />
              </label>
            </div>
          </Tabs.Content>
        </Tabs.Root>

        {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
        {sucesso ? <p className="sucesso-form" role="status">{sucesso}</p> : null}

        {!supabaseConfigured ? (
          <p className="erro-form" role="alert">{mensagemConfiguracao}</p>
        ) : null}
        <button className="btn vermelho largo auth-submit" type="submit" disabled={!supabaseConfigured || enviando}>
          {enviando ? 'Aguarde…' : aba === 'entrar' ? 'Entrar na Base Gaming' : 'Criar minha conta'}
        </button>
        {aba === 'registro' ? <p className="auth-nota">Novas contas recebem acesso de visualização.</p> : null}
      </form>
    </main>
  );
}
