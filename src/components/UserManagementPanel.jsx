import { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { cpfValido } from '../lib/identity';

export function UserManagementPanel({ currentUserId, onUserUpdated }) {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [salvandoId, setSalvandoId] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [criacaoAberta, setCriacaoAberta] = useState(false);
  const [criando, setCriando] = useState(false);
  const [novoUsuario, setNovoUsuario] = useState({
    name: '',
    email: '',
    cpf: '',
    phone: '',
    username: '',
    password: '',
    confirmPassword: '',
  });

  useEffect(() => {
    let ativo = true;
    async function carregarUsuarios() {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, phone, role, is_active, is_employee, is_operation')
        .order('username');
      if (error) throw error;
      if (ativo) setUsuarios(data);
    }

    carregarUsuarios()
      .catch((error) => {
        console.error('Não foi possível carregar os usuários.', error);
        if (ativo) setErro(`Não foi possível carregar os usuários: ${error.message}`);
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  function atualizarNovoUsuario(campo, valor) {
    setNovoUsuario((atual) => ({ ...atual, [campo]: valor }));
  }

  async function criarUsuario(event) {
    event.preventDefault();
    setErro('');
    setSucesso('');
    const username = novoUsuario.username.trim().toLowerCase();
    const phone = novoUsuario.phone.replace(/\D/g, '');
    if (!novoUsuario.name.trim() || !novoUsuario.email.trim() || !cpfValido(novoUsuario.cpf)) {
      setErro('Informe nome e e-mail válidos e confira os dígitos do CPF.');
      return;
    }
    if (phone.length < 10 || phone.length > 15) {
      setErro('Informe um telefone válido, com DDD.');
      return;
    }
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
      setErro('Username deve ter de 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.');
      return;
    }
    if (novoUsuario.password.length < 8) {
      setErro('A senha inicial deve ter pelo menos 8 caracteres.');
      return;
    }
    if (novoUsuario.password !== novoUsuario.confirmPassword) {
      setErro('As senhas não conferem.');
      return;
    }

    setCriando(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-create-user', {
        body: {
          name: novoUsuario.name.trim(),
          email: novoUsuario.email.trim(),
          cpf: novoUsuario.cpf,
          phone,
          username,
          password: novoUsuario.password,
        },
      });
      if (error) {
        let mensagem = error.message;
        if (error.context && typeof error.context.clone === 'function') {
          const resposta = await error.context.clone().json().catch(() => null);
          if (resposta?.error) mensagem = resposta.error;
        }
        throw new Error(mensagem);
      }
      if (!data?.user?.id) throw new Error('O serviço não retornou o usuário criado.');

      setUsuarios((atuais) => [...atuais, data.user].sort((a, b) => a.username.localeCompare(b.username)));
      setSucesso(`Conta @${data.user.username} criada com acesso somente de leitura.`);
      setNovoUsuario({
        name: '',
        email: '',
        cpf: '',
        phone: '',
        username: '',
        password: '',
        confirmPassword: '',
      });
      setCriacaoAberta(false);
    } catch (error) {
      setErro(`Não foi possível criar a conta: ${error.message}`);
    } finally {
      setCriando(false);
    }
  }

  async function atualizarUsuario(usuario, alteracoes) {
    if (
      usuario.id === currentUserId
      && !('is_employee' in alteracoes)
      && !('is_operation' in alteracoes)
    ) return;
    setSalvandoId(usuario.id);
    setErro('');
    setSucesso('');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(alteracoes)
        .eq('id', usuario.id)
        .select('id, username, phone, role, is_active, is_employee, is_operation')
        .single();
      if (error) throw error;
      setUsuarios((atuais) => atuais.map((item) => (item.id === data.id ? data : item)));
      onUserUpdated(data);
      if ('is_employee' in alteracoes) {
        setSucesso(`${data.username} ${data.is_employee ? 'marcado como funcionário' : 'removido da equipe'}.`);
      } else if ('is_operation' in alteracoes) {
        setSucesso(`${data.username} ${data.is_operation ? 'incluído na operação' : 'removido da operação'}.`);
      } else if ('role' in alteracoes) {
        setSucesso(`Papel de ${data.username} atualizado.`);
      } else {
        setSucesso(`Acesso de ${data.username} ${data.is_active ? 'liberado' : 'bloqueado'}.`);
      }
    } catch (error) {
      setErro(`Não foi possível atualizar ${usuario.username}: ${error.message}`);
    } finally {
      setSalvandoId(null);
    }
  }

  return (
    <section className="painel gestao-painel usuarios-painel" aria-label="Gerenciamento de equipe e usuários">
      <div className="lista-topo">
        <div>
          <h2>Equipe e usuários</h2>
          <p>Identifique cada conta pelo username, defina seu papel e as classificações de funcionário e operação.</p>
        </div>
        <button
          className="btn vermelho"
          type="button"
          onClick={() => {
            setErro('');
            setCriacaoAberta((aberta) => !aberta);
          }}
          aria-expanded={criacaoAberta}
        >
          {criacaoAberta ? <X size={17} aria-hidden="true" /> : <UserPlus size={17} aria-hidden="true" />}
          {criacaoAberta ? 'Cancelar criação' : 'Criar usuário'}
        </button>
      </div>

      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
      {sucesso ? <p className="sucesso-form" role="status">{sucesso}</p> : null}
      {criacaoAberta ? (
        <form className="cadastro-form usuario-criacao" onSubmit={criarUsuario}>
          <h3><UserPlus size={19} aria-hidden="true" />Criar conta de usuário</h3>
          <div className="usuario-criacao-grade">
            <label className="campo">
              Nome completo
              <input
                autoComplete="name"
                maxLength={120}
                required
                value={novoUsuario.name}
                onChange={(event) => atualizarNovoUsuario('name', event.target.value)}
              />
            </label>
            <label className="campo">
              E-mail
              <input
                type="email"
                autoComplete="email"
                required
                value={novoUsuario.email}
                onChange={(event) => atualizarNovoUsuario('email', event.target.value)}
              />
            </label>
            <label className="campo">
              CPF
              <input
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                required
                value={novoUsuario.cpf}
                onChange={(event) => atualizarNovoUsuario('cpf', event.target.value)}
              />
            </label>
            <label className="campo">
              Telefone com DDD
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(00) 00000-0000"
                required
                value={novoUsuario.phone}
                onChange={(event) => atualizarNovoUsuario('phone', event.target.value)}
              />
            </label>
            <label className="campo">
              Username
              <input
                autoComplete="username"
                autoCapitalize="none"
                maxLength={30}
                required
                value={novoUsuario.username}
                onChange={(event) => atualizarNovoUsuario('username', event.target.value)}
              />
            </label>
            <label className="campo">
              Senha inicial
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={novoUsuario.password}
                onChange={(event) => atualizarNovoUsuario('password', event.target.value)}
              />
            </label>
            <label className="campo">
              Confirmar senha
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={novoUsuario.confirmPassword}
                onChange={(event) => atualizarNovoUsuario('confirmPassword', event.target.value)}
              />
            </label>
          </div>
          <p className="nota">A conta será criada como somente leitura e poderá entrar imediatamente com a senha inicial.</p>
          <div className="acoes">
            <button className="btn" type="button" onClick={() => setCriacaoAberta(false)} disabled={criando}>
              Cancelar
            </button>
            <button className="btn vermelho" type="submit" disabled={criando}>
              {criando ? 'Criando…' : 'Criar conta'}
            </button>
          </div>
        </form>
      ) : null}
      {loading ? <p className="vazio">Carregando usuários…</p> : null}
      {!loading && usuarios.length ? (
        <ul className="lista lista-usuarios">
          {usuarios.map((usuario) => {
            const proprioUsuario = usuario.id === currentUserId;
            const salvando = salvandoId === usuario.id;
            return (
              <li className={`usuario-item${usuario.is_active ? '' : ' inativo'}`} key={usuario.id}>
                <div className="usuario-dados">
                  <strong>@{usuario.username}</strong>
                  <span>{usuario.phone || 'Telefone não informado'}</span>
                  {proprioUsuario ? <small>Sua conta</small> : null}
                </div>
                <div className="usuario-acoes">
                  <label className="usuario-funcionario ck">
                    <input
                      type="checkbox"
                      checked={usuario.is_employee}
                      disabled={salvando || salvandoId !== null}
                      onChange={(event) => atualizarUsuario(usuario, { is_employee: event.target.checked })}
                    />
                    Funcionário
                  </label>
                  <label className="usuario-funcionario ck">
                    <input
                      type="checkbox"
                      checked={usuario.is_operation}
                      disabled={salvando || salvandoId !== null}
                      onChange={(event) => atualizarUsuario(usuario, { is_operation: event.target.checked })}
                    />
                    Operação
                  </label>
                  <label className="campo">
                    Papel
                    <select
                      value={usuario.role}
                      disabled={proprioUsuario || salvando || salvandoId !== null}
                      onChange={(event) => atualizarUsuario(usuario, { role: event.target.value })}
                    >
                      <option value="user">Somente leitura</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </label>
                  <button
                    className={`btn${usuario.is_active ? ' perigo' : ''}`}
                    type="button"
                    disabled={proprioUsuario || salvando || salvandoId !== null}
                    onClick={() => atualizarUsuario(usuario, { is_active: !usuario.is_active })}
                  >
                    {salvando ? 'Salvando…' : usuario.is_active ? 'Bloquear acesso' : 'Liberar acesso'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {!loading && !usuarios.length && !erro ? <p className="vazio">Nenhum usuário encontrado.</p> : null}
    </section>
  );
}
