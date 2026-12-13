import { useEffect, useId, useState } from 'react';
import {
  Boxes,
  MapPin,
  Package,
  Pencil,
  Plus,
  Power,
  Search,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const CATEGORIAS = [
  'Cabeamento',
  'Mesas',
  'Monitores',
  'Periféricos',
  'Cadeiras',
  'Mobiliário',
  'Equipamentos',
  'Outros',
];
const ESTADOS = ['Novo', 'Bom', 'Atenção', 'Danificado'];
const CAMPOS = 'id, name, category, quantity, condition_status, location, notes, active';

function itemInicial(item) {
  return item
    ? { ...item }
    : {
      name: '',
      category: 'Cabeamento',
      quantity: 1,
      condition_status: 'Bom',
      location: '',
      notes: '',
      active: true,
    };
}

export function InventoryManagementPanel() {
  const [itens, setItens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [loteAberto, setLoteAberto] = useState(false);
  const [lote, setLote] = useState([]);
  const modalAberto = editor !== null;
  const tituloId = useId();

  const itensFiltrados = itens.filter((item) => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    const combinaBusca = !termo
      || `${item.name} ${item.location} ${item.notes}`.toLocaleLowerCase('pt-BR').includes(termo);
    return combinaBusca
      && (filtroCategoria === 'todas' || item.category === filtroCategoria)
      && (filtroEstado === 'todos'
        || (filtroEstado === 'ativos' ? item.active : !item.active));
  });

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const { data, error: erroConsulta } = await supabase
        .from('equipment_inventory')
        .select(CAMPOS)
        .order('category')
        .order('name');
      if (erroConsulta) throw erroConsulta;
      if (ativo) setItens(data);
    }

    carregar()
      .catch((erroCarregamento) => {
        console.error('Não foi possível carregar o inventário.', erroCarregamento);
        if (ativo) setErro(`Não foi possível carregar o inventário: ${erroCarregamento.message}`);
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    if (!modalAberto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [modalAberto]);

  useEffect(() => {
    if (!modalAberto) return undefined;
    const aoTeclar = (event) => {
      if (event.key === 'Escape' && !salvando) setEditor(null);
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [modalAberto, salvando]);

  function iniciarEdicao(item = null) {
    setErro('');
    setLoteAberto(false);
    setLote([]);
    setEditor(itemInicial(item));
  }

  function iniciarCadastroColetivo() {
    setErro('');
    setEditor(itemInicial());
    setLote([itemInicial()]);
    setLoteAberto(true);
  }

  function atualizarLote(indice, campo, valor) {
    setLote((atuais) => atuais.map((item, itemIndice) => (
      itemIndice === indice ? { ...item, [campo]: valor } : item
    )));
  }

  function removerItemLote(indice) {
    setLote((atuais) => atuais.filter((_, itemIndice) => itemIndice !== indice));
  }

  async function salvar(event) {
    event.preventDefault();
    setErro('');
    if (loteAberto) {
      if (!lote.length) {
        setErro('Adicione pelo menos um item ao lote.');
        return;
      }
      let itensValidados;
      try {
        itensValidados = lote.map((item, indice) => {
          const nome = item.name.trim();
          const quantidade = Number(item.quantity);
          if (!nome) throw new Error(`Informe o nome do item ${indice + 1}.`);
          if (!Number.isInteger(quantidade) || quantidade < 1) {
            throw new Error(`A quantidade do item ${indice + 1} deve ser um número inteiro maior que zero.`);
          }
          return {
            name: nome,
            category: item.category,
            quantity: quantidade,
            condition_status: item.condition_status,
            location: item.location.trim(),
            notes: item.notes.trim(),
            active: item.active,
          };
        });
      } catch (erroValidacao) {
        setErro(erroValidacao.message);
        return;
      }
      setSalvando(true);
      try {
        const { data, error: erroSalvar } = await supabase
          .from('equipment_inventory')
          .insert(itensValidados)
          .select(CAMPOS);
        if (erroSalvar) throw erroSalvar;
        setItens((atuais) => [
          ...atuais,
          ...(data || []),
        ].sort((a, b) => a.category.localeCompare(b.category, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR')));
        setEditor(null);
        setLote([]);
        setLoteAberto(false);
      } catch (erroSalvar) {
        setErro(`Não foi possível salvar os itens: ${erroSalvar.message}`);
      } finally {
        setSalvando(false);
      }
      return;
    }
    const nome = editor.name.trim();
    const quantidade = Number(editor.quantity);
    if (!nome) {
      setErro('Informe o nome do item.');
      return;
    }
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      setErro('A quantidade deve ser um número inteiro maior que zero.');
      return;
    }

    setSalvando(true);
    try {
      const { data, error: erroSalvar } = await supabase
        .from('equipment_inventory')
        .upsert({
          ...(editor.id ? { id: editor.id } : {}),
          name: nome,
          category: editor.category,
          quantity: quantidade,
          condition_status: editor.condition_status,
          location: editor.location.trim(),
          notes: editor.notes.trim(),
          active: editor.active,
        })
        .select(CAMPOS)
        .single();
      if (erroSalvar) throw erroSalvar;
      setItens((atuais) => [
        ...atuais.filter((item) => item.id !== data.id),
        data,
      ].sort((a, b) => a.category.localeCompare(b.category, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR')));
      setEditor(null);
    } catch (erroSalvar) {
      setErro(`Não foi possível salvar o item: ${erroSalvar.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(item) {
    setErro('');
    setSalvando(true);
    try {
      const { data, error: erroAtualizar } = await supabase
        .from('equipment_inventory')
        .update({ active: !item.active })
        .eq('id', item.id)
        .select(CAMPOS)
        .single();
      if (erroAtualizar) throw erroAtualizar;
      setItens((atuais) => atuais.map((atual) => (atual.id === data.id ? data : atual)));
    } catch (erroAtualizar) {
      setErro(`Não foi possível atualizar o item: ${erroAtualizar.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function remover(item) {
    if (!window.confirm(`Excluir "${item.name}" do inventário?`)) return;
    setErro('');
    setSalvando(true);
    try {
      const { error: erroRemover } = await supabase
        .from('equipment_inventory')
        .delete()
        .eq('id', item.id);
      if (erroRemover) throw erroRemover;
      setItens((atuais) => atuais.filter((atual) => atual.id !== item.id));
    } catch (erroRemover) {
      setErro(`Não foi possível excluir o item: ${erroRemover.message}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="painel gestao-painel inventario-painel" aria-label="Inventário de equipamentos">
      <div className="lista-topo computador-cabecalho">
        <div>
          <span className="computador-sobretitulo"><Boxes size={14} aria-hidden="true" />PATRIMÔNIO</span>
          <h2>Inventário de equipamentos</h2>
          <p>Controle quantidade, categoria, conservação e localização dos itens.</p>
        </div>
        <div className="card-acoes">
          <button className="btn" type="button" onClick={() => iniciarEdicao()} disabled={salvando}>
            <Plus size={16} aria-hidden="true" />Adicionar item
          </button>
          <button className="btn vermelho" type="button" onClick={iniciarCadastroColetivo} disabled={salvando}>
            <Plus size={16} aria-hidden="true" />Adicionar vários
          </button>
        </div>
      </div>

      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
      <div className="inventario-filtros" aria-label="Filtros do inventário">
        <label className="campo inventario-busca">
          <span><Search size={14} aria-hidden="true" />Buscar item ou local</span>
          <input value={busca} onChange={(event) => setBusca(event.target.value)} />
        </label>
        <label className="campo">
          Categoria
          <select value={filtroCategoria} onChange={(event) => setFiltroCategoria(event.target.value)}>
            <option value="todas">Todas as categorias</option>
            {CATEGORIAS.map((categoria) => <option value={categoria} key={categoria}>{categoria}</option>)}
          </select>
        </label>
        <label className="campo">
          Disponibilidade
          <select value={filtroEstado} onChange={(event) => setFiltroEstado(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
          </select>
        </label>
      </div>

      {modalAberto ? (
        <div className="overlay" onClick={(event) => {
          if (event.target === event.currentTarget && !salvando) setEditor(null);
        }}>
          <form
            className={`modal asset-modal${loteAberto ? ' asset-modal-lote' : ''}`}
            onClick={(event) => event.stopPropagation()}
            onSubmit={salvar}
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
          >
            <div className="computador-modal-topo">
              <h2 id={tituloId} className="form-titulo">
                {editor.id ? <Pencil size={19} aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}
                {editor.id ? 'Editar item do inventário' : loteAberto ? 'Adicionar vários itens ao inventário' : 'Adicionar item ao inventário'}
              </h2>
              <button
                className="btn"
                type="button"
                aria-label="Fechar formulário do inventário"
                onClick={() => setEditor(null)}
                disabled={salvando}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            {loteAberto ? (
              <div className="inventario-lote">
                {lote.map((item, indice) => (
                  <fieldset className="inventario-lote-item" key={indice}>
                    <legend>Item {indice + 1}</legend>
                    <label className="campo">
                      Nome do item
                      <input
                        required
                        maxLength={120}
                        value={item.name}
                        onChange={(event) => atualizarLote(indice, 'name', event.target.value)}
                      />
                    </label>
                    <div className="duo">
                      <label className="campo">
                        Categoria
                        <select value={item.category} onChange={(event) => atualizarLote(indice, 'category', event.target.value)}>
                          {CATEGORIAS.map((categoria) => <option value={categoria} key={categoria}>{categoria}</option>)}
                        </select>
                      </label>
                      <label className="campo">
                        Quantidade
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={item.quantity}
                          onChange={(event) => atualizarLote(indice, 'quantity', event.target.value)}
                        />
                      </label>
                    </div>
                    <div className="duo">
                      <label className="campo">
                        Conservação
                        <select value={item.condition_status} onChange={(event) => atualizarLote(indice, 'condition_status', event.target.value)}>
                          {ESTADOS.map((estado) => <option value={estado} key={estado}>{estado}</option>)}
                        </select>
                      </label>
                      <label className="campo">
                        Localização
                        <input
                          maxLength={120}
                          value={item.location}
                          onChange={(event) => atualizarLote(indice, 'location', event.target.value)}
                        />
                      </label>
                    </div>
                    <label className="campo">
                      Observações
                      <textarea
                        rows="2"
                        maxLength={1000}
                        value={item.notes}
                        onChange={(event) => atualizarLote(indice, 'notes', event.target.value)}
                      />
                    </label>
                    {lote.length > 1 ? (
                      <button className="btn perigo" type="button" onClick={() => removerItemLote(indice)}>
                        <Trash2 size={15} aria-hidden="true" />Remover item
                      </button>
                    ) : null}
                  </fieldset>
                ))}
                <button
                  className="btn"
                  type="button"
                  onClick={() => setLote((atuais) => [...atuais, itemInicial()])}
                >
                  <Plus size={16} aria-hidden="true" />Adicionar outro item
                </button>
              </div>
            ) : (
              <>
            <label className="campo">
              Nome do item
              <input autoFocus required maxLength={120} value={editor.name} onChange={(event) => setEditor((atual) => ({ ...atual, name: event.target.value }))} />
            </label>
            <div className="duo">
              <label className="campo">
                Categoria
                <select value={editor.category} onChange={(event) => setEditor((atual) => ({ ...atual, category: event.target.value }))}>
                  {CATEGORIAS.map((categoria) => <option value={categoria} key={categoria}>{categoria}</option>)}
                </select>
              </label>
              <label className="campo">
                Quantidade
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editor.quantity}
                  onChange={(event) => setEditor((atual) => ({ ...atual, quantity: event.target.value }))}
                />
              </label>
            </div>
            <div className="duo">
              <label className="campo">
                Estado de conservação
                <select
                  value={editor.condition_status}
                  onChange={(event) => setEditor((atual) => ({ ...atual, condition_status: event.target.value }))}
                >
                  {ESTADOS.map((estado) => <option value={estado} key={estado}>{estado}</option>)}
                </select>
              </label>
              <label className="campo">
                Localização
                <input maxLength={120} placeholder="Ex.: Sala principal" value={editor.location} onChange={(event) => setEditor((atual) => ({ ...atual, location: event.target.value }))} />
              </label>
            </div>
            <label className="campo">
              Observações
              <textarea rows="3" maxLength={1000} value={editor.notes} onChange={(event) => setEditor((atual) => ({ ...atual, notes: event.target.value }))} />
            </label>
              </>
            )}
            {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
            <div className="acoes">
              <button className="btn" type="button" onClick={() => setEditor(null)} disabled={salvando}>Cancelar</button>
              <button className="btn vermelho" type="submit" disabled={salvando}>
                {salvando ? <Power size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                {salvando ? 'Salvando…' : loteAberto ? `Salvar ${lote.length} itens` : 'Salvar item'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {loading ? <p className="vazio">Carregando inventário…</p> : null}
      {!loading && itensFiltrados.length ? (
        <div className="inventario-grade">
          {itensFiltrados.map((item) => (
            <article className={`inventario-card${item.active ? '' : ' inativo'}`} key={item.id}>
              <div className="inventario-card-topo">
                <span className="computador-icon" aria-hidden="true"><Package size={19} /></span>
                <div>
                  <span className="inventario-categoria">{item.category}</span>
                  <h3>{item.name}</h3>
                </div>
              </div>
              <dl className="inventario-detalhes">
                <div><dt>Quantidade</dt><dd>{item.quantity}</dd></div>
                <div><dt>Conservação</dt><dd>{item.condition_status}</dd></div>
                <div><dt><MapPin size={13} aria-hidden="true" />Local</dt><dd>{item.location || 'Não informado'}</dd></div>
              </dl>
              {item.notes ? <p className="inventario-notas">{item.notes}</p> : null}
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
                  <Power size={15} aria-hidden="true" />{item.active ? 'Desativar' : 'Ativar'}
                </button>
                <button className="btn perigo" type="button" onClick={() => remover(item)} disabled={salvando}>
                  <Trash2 size={15} aria-hidden="true" />Excluir
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {!loading && itens.length > 0 && !itensFiltrados.length ? (
        <p className="vazio">Nenhum item corresponde aos filtros.</p>
      ) : null}
      {!loading && !itens.length ? <p className="vazio">O inventário ainda está vazio.</p> : null}
    </section>
  );
}
