import { useState } from 'react';

export function ManagementPanel({ tipo, itens, onSave, onToggle }) {
  const [editando, setEditando] = useState(null);
  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const singular = tipo === 'funcionarios' ? 'funcionário' : 'máquina';
  const plural = tipo === 'funcionarios' ? 'Funcionários' : 'Máquinas';

  function iniciarEdicao(item = null) {
    setFormAberto(true);
    setEditando(item);
    setNome(item?.name || '');
  }

  function cancelarEdicao() {
    setFormAberto(false);
    setEditando(null);
    setNome('');
  }

  async function enviar(event) {
    event.preventDefault();
    if (!nome.trim()) return;
    setSalvando(true);
    try {
      await onSave({
        ...(editando ? { id: editando.id } : {}),
        name: nome.trim(),
        active: editando?.active ?? true,
      });
      cancelarEdicao();
    } catch {
      // O erro detalhado fica visível no aviso global da tela.
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="painel gestao-painel" aria-label={`Cadastro de ${plural.toLowerCase()}`}>
      <div className="lista-topo">
        <div>
          <h2>{plural}</h2>
          <p>Cadastre, edite ou desative {plural.toLowerCase()}.</p>
        </div>
        <button className="btn vermelho" type="button" onClick={() => iniciarEdicao()}>
          Novo {singular}
        </button>
      </div>

      {formAberto ? (
        <form className="cadastro-form" onSubmit={enviar}>
          <label className="campo">
            Nome do {singular}
            <input
              autoFocus
              required
              maxLength="100"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
            />
          </label>
          <div className="acoes">
            <button className="btn" type="button" onClick={cancelarEdicao}>Cancelar</button>
            <button className="btn vermelho" type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      ) : null}

      {itens.length ? (
        <ul className="lista lista-cadastros">
          {itens.map((item) => (
            <li className={`cadastro-item${item.active ? '' : ' inativo'}`} key={item.id}>
              <span>
                <strong>{item.name}</strong>
                {!item.active ? <small>Inativo</small> : null}
              </span>
              <div className="card-acoes">
                <button className="btn" type="button" onClick={() => iniciarEdicao(item)}>Editar</button>
                <button
                  className={`btn${item.active ? ' perigo' : ''}`}
                  type="button"
                  onClick={() => onToggle({ ...item, active: !item.active }).catch(() => {})}
                >
                  {item.active ? 'Desativar' : 'Ativar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="vazio">Nenhum cadastro ainda.</p>
      )}
    </section>
  );
}
