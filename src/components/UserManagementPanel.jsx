import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function UserManagementPanel({ currentUserId, onUserUpdated }) {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [salvandoId, setSalvandoId] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    let ativo = true;
    async function carregarUsuarios() {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, phone, role, is_active, is_employee')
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

  async function atualizarUsuario(usuario, alteracoes) {
    if (usuario.id === currentUserId && !('is_employee' in alteracoes)) return;
    setSalvandoId(usuario.id);
    setErro('');
    setSucesso('');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(alteracoes)
        .eq('id', usuario.id)
        .select('id, username, phone, role, is_active, is_employee')
        .single();
      if (error) throw error;
      setUsuarios((atuais) => atuais.map((item) => (item.id === data.id ? data : item)));
      onUserUpdated(data);
      if ('is_employee' in alteracoes) {
        setSucesso(`${data.username} ${data.is_employee ? 'marcado como funcionário' : 'removido da equipe'}.`);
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
          <p>Identifique cada conta pelo username, defina seu papel e marque quem faz parte da equipe.</p>
        </div>
      </div>

      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
      {sucesso ? <p className="sucesso-form" role="status">{sucesso}</p> : null}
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
