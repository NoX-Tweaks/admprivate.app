import { useState } from 'react';
import { Monitor, Pencil, Plus, Power, Save, Tag, Tags, Users, X } from 'lucide-react';

export function ManagementPanel({ tipo, itens, onSave, onToggle }) {
  const [editando, setEditando] = useState(null);
  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroLocal, setErroLocal] = useState('');
  const categoriaMaquinas = tipo === 'categorias-maquinas';
  const singular = categoriaMaquinas ? 'categoria' : tipo === 'funcionarios' ? 'funcionário' : 'máquina';
  const plural = categoriaMaquinas
    ? 'Categorias de máquinas'
    : tipo === 'funcionarios' ? 'Funcionários' : 'Máquinas';
  const IconeLista = categoriaMaquinas ? Tags : tipo === 'funcionarios' ? Users : Monitor;
  const IconeItem = categoriaMaquinas ? Tag : IconeLista;

  function iniciarEdicao(item = null) {
    setErroLocal('');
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
    setErroLocal('');
    setSalvando(true);
    try {
      await onSave({
        ...(editando ? { id: editando.id } : {}),
        name: nome.trim(),
        active: editando?.active ?? true,
      });
      cancelarEdicao();
    } catch (error) {
      setErroLocal(`Não foi possível salvar: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(item) {
    setErroLocal('');
    setSalvando(true);
    try {
      await onToggle({ ...item, active: !item.active });
    } catch (error) {
      setErroLocal(`Não foi possível atualizar ${item.name}: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="painel gestao-painel" aria-label={`Cadastro de ${plural.toLowerCase()}`}>
      <div className="lista-topo">
        <div>
          <h2 className="gestao-titulo"><IconeLista size={21} aria-hidden="true" />{plural}</h2>
          <p>
            {categoriaMaquinas
              ? 'Defina as categorias independentes que podem ser selecionadas nas reservas.'
              : `Cadastre, edite ou desative ${plural.toLowerCase()}.`}
          </p>
        </div>
        <button className="btn vermelho" type="button" onClick={() => iniciarEdicao()} disabled={salvando}>
          <Plus size={16} aria-hidden="true" />
          {categoriaMaquinas ? 'Nova categoria' : `Novo ${singular}`}
        </button>
      </div>

      {erroLocal ? <p className="erro-form" role="alert">{erroLocal}</p> : null}
      {formAberto ? (
        <form className="cadastro-form" onSubmit={enviar}>
          <label className="campo">
            {categoriaMaquinas ? 'Nome da categoria' : `Nome do ${singular}`}
            <input
              autoFocus
              required
              maxLength="100"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
            />
          </label>
          <div className="acoes">
            <button className="btn" type="button" onClick={cancelarEdicao} disabled={salvando}>
              <X size={16} aria-hidden="true" />Cancelar
            </button>
            <button className="btn vermelho" type="submit" disabled={salvando}>
              {salvando ? <Power size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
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
                <strong className="cadastro-nome"><IconeItem size={17} aria-hidden="true" />{item.name}</strong>
                {!item.active ? <small>Inativo</small> : null}
              </span>
              <div className="card-acoes">
                <button className="btn" type="button" onClick={() => iniciarEdicao(item)} disabled={salvando}>
                  <Pencil size={15} aria-hidden="true" />Editar
                </button>
                <button
                  className={`btn${item.active ? ' perigo' : ''}`}
                  type="button"
                  onClick={() => alternarAtivo(item)}
                  disabled={salvando}
                >
                  <Power size={15} aria-hidden="true" />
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
