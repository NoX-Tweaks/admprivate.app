import { useState } from 'react';
import { CONTAS_DEMO } from '../auth/accounts';
import { useAuth } from '../auth/AuthContext';

export function LoginScreen() {
  const { login } = useAuth();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');

  function enviar(event) {
    event.preventDefault();
    if (!usuario.trim() || !senha) {
      setErro('Informe usuário e senha.');
      return;
    }
    setErro(login(usuario, senha));
  }

  return (
    <main className="login-pagina">
      <form className="login-card" onSubmit={enviar}>
        <div className="marca-bloco">
          <span className="marca" aria-hidden="true">LH</span>
          <div>
            <h1>Agenda Lan House</h1>
            <p>Acesso da equipe</p>
          </div>
        </div>

        <label className="campo">
          Usuário
          <input
            name="usuario"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            value={usuario}
            onChange={(event) => setUsuario(event.target.value)}
            aria-invalid={erro ? 'true' : undefined}
          />
        </label>
        <label className="campo">
          Senha
          <input
            name="senha"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            aria-invalid={erro ? 'true' : undefined}
          />
        </label>

        {erro ? <p className="erro-form" role="alert">{erro}</p> : null}

        <button className="btn vermelho largo" type="submit">Entrar</button>

        <aside className="demo">
          <p>Acessos de demonstração</p>
          <ul>
            {CONTAS_DEMO.map((conta) => (
              <li key={conta.login}>
                <b>{conta.login}</b>
                <span>{conta.senha}</span>
                <small>{conta.papel}</small>
              </li>
            ))}
          </ul>
        </aside>
      </form>
    </main>
  );
}
