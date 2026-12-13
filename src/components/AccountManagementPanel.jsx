import { useEffect, useState } from 'react';

export function AccountManagementPanel({ user, onUpdateProfile, onUpdateEmail, onUpdatePassword }) {
  const [username, setUsername] = useState(user.nome);
  const [phone, setPhone] = useState(user.phone || '');
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [saving, setSaving] = useState('');
  const [feedback, setFeedback] = useState({});

  useEffect(() => {
    setUsername(user.nome);
    setPhone(user.phone || '');
  }, [user.nome, user.phone]);

  function limparFeedback(area) {
    setFeedback((atual) => ({ ...atual, [area]: null }));
  }

  async function salvarPerfil(event) {
    event.preventDefault();
    limparFeedback('perfil');
    if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(username.trim())) {
      setFeedback((atual) => ({
        ...atual,
        perfil: { erro: 'Username deve ter de 3 a 30 caracteres: letras, números, espaços, ponto, hífen ou sublinhado.' },
      }));
      return;
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setFeedback((atual) => ({ ...atual, perfil: { erro: 'Informe um telefone válido, com DDD.' } }));
      return;
    }

    setSaving('perfil');
    try {
      const perfil = await onUpdateProfile({ username, phone });
      setFeedback((atual) => ({ ...atual, perfil: { sucesso: 'Perfil atualizado.' } }));
      setUsername(perfil.username);
      setPhone(perfil.phone);
    } catch (error) {
      setFeedback((atual) => ({ ...atual, perfil: { erro: `Não foi possível salvar o perfil: ${error.message}` } }));
    } finally {
      setSaving('');
    }
  }

  async function salvarEmail(event) {
    event.preventDefault();
    limparFeedback('email');
    if (newEmail.trim().toLowerCase() === user.email.toLowerCase()) {
      setFeedback((atual) => ({ ...atual, email: { erro: 'Informe um endereço diferente do atual.' } }));
      return;
    }

    setSaving('email');
    try {
      const resultado = await onUpdateEmail(newEmail);
      setFeedback((atual) => ({
        ...atual,
        email: {
          sucesso: resultado.confirmado
            ? 'E-mail atualizado.'
            : 'Solicitação enviada. Confirme a alteração pelos links enviados pelo Supabase; o e-mail atual continua ativo até a confirmação.',
        },
      }));
      setNewEmail('');
    } catch (error) {
      setFeedback((atual) => ({ ...atual, email: { erro: `Não foi possível alterar o e-mail: ${error.message}` } }));
    } finally {
      setSaving('');
    }
  }

  async function salvarSenha(event) {
    event.preventDefault();
    limparFeedback('senha');
    if (password.length < 8) {
      setFeedback((atual) => ({ ...atual, senha: { erro: 'A senha deve ter pelo menos 8 caracteres.' } }));
      return;
    }
    if (password !== passwordConfirmation) {
      setFeedback((atual) => ({ ...atual, senha: { erro: 'As senhas não conferem.' } }));
      return;
    }

    setSaving('senha');
    try {
      await onUpdatePassword(password);
      setFeedback((atual) => ({ ...atual, senha: { sucesso: 'Senha atualizada.' } }));
      setPassword('');
      setPasswordConfirmation('');
    } catch (error) {
      setFeedback((atual) => ({ ...atual, senha: { erro: `Não foi possível alterar a senha: ${error.message}` } }));
    } finally {
      setSaving('');
    }
  }

  return (
    <section className="painel gestao-painel conta-painel" aria-label="Gerenciamento da conta">
      <div className="lista-topo">
        <div>
          <h2>Minha conta</h2>
          <p>Atualize seus dados e credenciais de acesso.</p>
        </div>
      </div>

      <div className="conta-secoes">
        <form className="conta-secao" onSubmit={salvarPerfil}>
          <h3>Perfil</h3>
          <label className="campo">
            Username
            <input
              autoComplete="username"
              autoCapitalize="words"
              maxLength={30}
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>
          <label className="campo">
            Telefone
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {feedback.perfil?.erro ? <p className="erro-form" role="alert">{feedback.perfil.erro}</p> : null}
          {feedback.perfil?.sucesso ? <p className="sucesso-form" role="status">{feedback.perfil.sucesso}</p> : null}
          <button className="btn vermelho" type="submit" disabled={saving !== ''}>
            {saving === 'perfil' ? 'Salvando…' : 'Salvar perfil'}
          </button>
        </form>

        <form className="conta-secao" onSubmit={salvarEmail}>
          <h3>E-mail</h3>
          <p className="conta-atual">Atual: <strong>{user.email}</strong></p>
          <label className="campo">
            Novo e-mail
            <input
              type="email"
              autoComplete="email"
              required
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
            />
          </label>
          {feedback.email?.erro ? <p className="erro-form" role="alert">{feedback.email.erro}</p> : null}
          {feedback.email?.sucesso ? <p className="sucesso-form" role="status">{feedback.email.sucesso}</p> : null}
          <button className="btn vermelho" type="submit" disabled={saving !== ''}>
            {saving === 'email' ? 'Enviando…' : 'Alterar e-mail'}
          </button>
        </form>

        <form className="conta-secao" onSubmit={salvarSenha}>
          <h3>Senha</h3>
          <label className="campo">
            Nova senha
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className="campo">
            Confirmar nova senha
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
            />
          </label>
          {feedback.senha?.erro ? <p className="erro-form" role="alert">{feedback.senha.erro}</p> : null}
          {feedback.senha?.sucesso ? <p className="sucesso-form" role="status">{feedback.senha.sucesso}</p> : null}
          <button className="btn vermelho" type="submit" disabled={saving !== ''}>
            {saving === 'senha' ? 'Salvando…' : 'Alterar senha'}
          </button>
        </form>
      </div>
    </section>
  );
}
