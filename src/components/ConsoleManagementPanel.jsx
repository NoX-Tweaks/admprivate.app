import { useEffect, useId, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Pencil,
  Plus,
  Power,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const JOGOS_PS5 = [
  'FIFA 23',
  'EA SPORTS FC 25',
  'EA SPORTS FC 26',
  'Grand Theft Auto VI',
  'Call of Duty: Warzone',
  'Fortnite',
  'Mortal Kombat 1',
  'Minecraft',
  'NBA 2K26',
  'Rocket League',
];

export function ConsoleManagementPanel() {
  const [consoles, setConsoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [jogoEditando, setJogoEditando] = useState(null);
  const [filtroJogo, setFiltroJogo] = useState('todos');
  const [filtroAtividade, setFiltroAtividade] = useState('todos');
  const modalAberto = editor !== null;
  const tituloId = useId();
  const proximoNumero = consoles.reduce(
    (maior, consoleItem) => Math.max(maior, consoleItem.console_number),
    0,
  ) + 1;
  const jogosDisponiveis = [...new Set([
    ...JOGOS_PS5,
    ...consoles.flatMap((consoleItem) => consoleItem.games || []),
  ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const consolesFiltrados = consoles
    .filter((consoleItem) => filtroJogo === 'todos' || consoleItem.games?.includes(filtroJogo))
    .filter((consoleItem) => filtroAtividade === 'todos'
      || (filtroAtividade === 'ativos' ? consoleItem.active : !consoleItem.active));

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const { data, error: erroConsulta } = await supabase
        .from('consoles')
        .select('id, console_number, console_type, games, notes, active')
        .order('console_number');
      if (erroConsulta) throw erroConsulta;
      if (ativo) setConsoles(data);
    }

    carregar()
      .catch((erroCarregamento) => {
        console.error('Não foi possível carregar os consoles.', erroCarregamento);
        if (ativo) setErro(`Não foi possível carregar os consoles: ${erroCarregamento.message}`);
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

  function iniciarEdicao(consoleItem = null) {
    setErro('');
    setJogoEditando(null);
    setEditor(consoleItem
      ? { ...consoleItem, games: [...(consoleItem.games || [])] }
      : { console_number: proximoNumero, console_type: 'PS5', games: [], notes: '', active: true });
  }

  function iniciarEdicaoJogo(index, nome) {
    setErro('');
    setJogoEditando({ index, nome });
  }

  function cancelarEdicaoNomeJogo() {
    setJogoEditando(null);
    setErro('');
  }

  function aplicarNomeJogo() {
    const nome = jogoEditando.nome.trim();
    if (!nome) {
      setErro('O nome do jogo não pode ficar vazio.');
      return;
    }
    if (editor.games.some((jogo, index) => (
      index !== jogoEditando.index
      && jogo.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR')
    ))) {
      setErro('Esse nome já está sendo usado neste console.');
      return;
    }
    setEditor((atual) => ({
      ...atual,
      games: atual.games.map((jogo, index) => (index === jogoEditando.index ? nome : jogo)),
    }));
    setJogoEditando(null);
    setErro('');
  }

  function alternarJogo(nome) {
    setJogoEditando(null);
    setErro('');
    setEditor((atual) => ({
      ...atual,
      games: atual.games.includes(nome)
        ? atual.games.filter((item) => item !== nome)
        : [...atual.games, nome],
    }));
  }

  async function salvar(event) {
    event.preventDefault();
    setErro('');
    if (jogoEditando) {
      setErro('Aplique ou cancele a edição do nome do jogo antes de salvar o console.');
      return;
    }
    const numero = Number(editor.console_number);
    if (!Number.isInteger(numero) || numero < 1) {
      setErro('Informe uma numeração inteira maior que zero.');
      return;
    }

    setSalvando(true);
    try {
      const { data, error: erroSalvar } = await supabase
        .from('consoles')
        .upsert({
          ...(editor.id ? { id: editor.id } : {}),
          console_number: numero,
          console_type: 'PS5',
          games: [...new Set(editor.games)],
          notes: editor.notes.trim(),
          active: editor.active,
        })
        .select('id, console_number, console_type, games, notes, active')
        .single();
      if (erroSalvar) {
        throw new Error(erroSalvar.code === '23505'
          ? `O número ${numero} já está cadastrado.`
          : erroSalvar.message);
      }
      setConsoles((atuais) => [
        ...atuais.filter((item) => item.id !== data.id),
        data,
      ].sort((a, b) => a.console_number - b.console_number));
      setEditor(null);
    } catch (erroSalvar) {
      setErro(`Não foi possível salvar o console: ${erroSalvar.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function duplicar(consoleItem) {
    setErro('');
    setSalvando(true);
    try {
      const { data, error: erroSalvar } = await supabase
        .from('consoles')
        .insert({
          console_number: proximoNumero,
          console_type: 'PS5',
          games: [...(consoleItem.games || [])],
          notes: consoleItem.notes || '',
          active: true,
        })
        .select('id, console_number, console_type, games, notes, active')
        .single();
      if (erroSalvar) throw erroSalvar;
      setConsoles((atuais) => [...atuais, data].sort((a, b) => a.console_number - b.console_number));
    } catch (erroDuplicacao) {
      setErro(`Não foi possível duplicar o console: ${erroDuplicacao.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(consoleItem) {
    setErro('');
    setSalvando(true);
    try {
      const { data, error: erroSalvar } = await supabase
        .from('consoles')
        .update({ active: !consoleItem.active })
        .eq('id', consoleItem.id)
        .select('id, console_number, console_type, games, notes, active')
        .single();
      if (erroSalvar) throw erroSalvar;
      setConsoles((atuais) => atuais.map((item) => (item.id === data.id ? data : item)));
    } catch (erroSalvar) {
      setErro(`Não foi possível atualizar o console: ${erroSalvar.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function remover(consoleItem) {
    if (!window.confirm(`Excluir o PS5 ${consoleItem.console_number}?`)) return;
    setErro('');
    setSalvando(true);
    try {
      const { error: erroRemover } = await supabase
        .from('consoles')
        .delete()
        .eq('id', consoleItem.id);
      if (erroRemover) throw erroRemover;
      setConsoles((atuais) => atuais.filter((item) => item.id !== consoleItem.id));
    } catch (erroRemover) {
      setErro(`Não foi possível excluir o console: ${erroRemover.message}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="painel gestao-painel consoles-painel" aria-label="Gestão de consoles">
      <div className="lista-topo computador-cabecalho">
        <div>
          <span className="computador-sobretitulo"><Gamepad2 size={14} aria-hidden="true" />INVENTÁRIO</span>
          <h2>Consoles PlayStation 5</h2>
          <p>Cadastre cada PS5 e mantenha a lista de jogos instalados atualizada.</p>
        </div>
        <button className="btn vermelho" type="button" onClick={() => iniciarEdicao()} disabled={salvando}>
          <Plus size={16} aria-hidden="true" />Adicionar PS5
        </button>
      </div>

      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
      <div className="computador-filtros consoles-filtros" aria-label="Filtros de consoles">
        <label className="campo">
          <span><Gamepad2 size={14} aria-hidden="true" />Jogo instalado</span>
          <select value={filtroJogo} onChange={(event) => setFiltroJogo(event.target.value)}>
            <option value="todos">Todos os jogos</option>
            {jogosDisponiveis.map((jogo) => <option value={jogo} key={jogo}>{jogo}</option>)}
          </select>
        </label>
        <label className="campo">
          <span><Power size={14} aria-hidden="true" />Disponibilidade</span>
          <select value={filtroAtividade} onChange={(event) => setFiltroAtividade(event.target.value)}>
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
            className="modal computador-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={salvar}
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
          >
            <div className="computador-modal-topo">
              <h2 id={tituloId} className="form-titulo">
                <Gamepad2 size={19} aria-hidden="true" />
                {editor.id ? `Editar PS5 ${editor.console_number}` : 'Adicionar console PS5'}
              </h2>
              <button
                className="btn"
                type="button"
                aria-label="Fechar edição do console"
                onClick={() => setEditor(null)}
                disabled={salvando}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="computador-modal-grade">
              <label className="campo">
                Número do console
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editor.console_number}
                  onChange={(event) => setEditor((atual) => ({ ...atual, console_number: event.target.value }))}
                />
              </label>
              <label className="campo">
                Modelo
                <input value="PlayStation 5" readOnly />
              </label>
              <label className="campo console-observacao">
                Observações
                <textarea
                  rows="2"
                  maxLength="500"
                  value={editor.notes}
                  onChange={(event) => setEditor((atual) => ({ ...atual, notes: event.target.value }))}
                />
              </label>
              <fieldset className="jogos-selecao">
                <legend><Gamepad2 size={16} aria-hidden="true" />Jogos instalados</legend>
                <p className="jogos-ajuda">Marque os jogos instalados. Use o lápis para editar um nome.</p>
                <div className="jogos-opcoes">
                  {JOGOS_PS5.map((jogo) => {
                    const index = editor.games.indexOf(jogo);
                    return (
                      <div className="jogo-opcao-linha" key={jogo}>
                        {jogoEditando?.index === index && index !== -1 ? (
                          <div className="jogo-opcao jogo-opcao-editor">
                            <Gamepad2 className="jogo-marca-generica" size={19} aria-hidden="true" />
                            <input
                              className="jogo-nome-editor"
                              aria-label="Novo nome do jogo"
                              maxLength={80}
                              autoFocus
                              value={jogoEditando.nome}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  aplicarNomeJogo();
                                } else if (event.key === 'Escape') {
                                  event.stopPropagation();
                                  cancelarEdicaoNomeJogo();
                                }
                              }}
                              onChange={(event) => setJogoEditando((atual) => ({
                                ...atual,
                                nome: event.target.value,
                              }))}
                            />
                            <span className="jogo-opcao-acoes">
                              <button className="jogo-editar" type="button" aria-label="Aplicar nome" onClick={aplicarNomeJogo}>
                                <Check size={15} aria-hidden="true" />
                              </button>
                              <button className="jogo-editar" type="button" aria-label="Cancelar edição do nome" onClick={cancelarEdicaoNomeJogo}>
                                <X size={15} aria-hidden="true" />
                              </button>
                            </span>
                          </div>
                        ) : (
                          <>
                            <label className={`jogo-opcao${index !== -1 ? ' selecionado' : ''}`}>
                              <input
                                type="checkbox"
                                checked={index !== -1}
                                disabled={jogoEditando !== null}
                                onChange={() => alternarJogo(jogo)}
                              />
                              <Gamepad2 className="jogo-marca-generica" size={19} aria-hidden="true" />
                              <span>{jogo}</span>
                            </label>
                            {index !== -1 ? (
                              <button
                                className="jogo-editar"
                                type="button"
                                aria-label={`Editar nome de ${jogo}`}
                                disabled={jogoEditando !== null}
                                onClick={() => iniciarEdicaoJogo(index, jogo)}
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    );
                  })}
                  {editor.games
                    .map((jogo, index) => ({ jogo, index: editor.games.indexOf(jogo) }))
                    .filter(({ jogo }) => !JOGOS_PS5.includes(jogo))
                    .map(({ jogo, index }) => (
                      <div className="jogo-opcao-linha" key={jogo}>
                        {jogoEditando?.index === index ? (
                          <div className="jogo-opcao jogo-opcao-editor legado">
                            <Gamepad2 className="jogo-marca-generica" size={19} aria-hidden="true" />
                            <input
                              className="jogo-nome-editor"
                              aria-label="Novo nome do jogo"
                              maxLength={80}
                              autoFocus
                              value={jogoEditando.nome}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  aplicarNomeJogo();
                                } else if (event.key === 'Escape') {
                                  event.stopPropagation();
                                  cancelarEdicaoNomeJogo();
                                }
                              }}
                              onChange={(event) => setJogoEditando((atual) => ({
                                ...atual,
                                nome: event.target.value,
                              }))}
                            />
                            <span className="jogo-opcao-acoes">
                              <button className="jogo-editar" type="button" aria-label="Aplicar nome" onClick={aplicarNomeJogo}>
                                <Check size={15} aria-hidden="true" />
                              </button>
                              <button className="jogo-editar" type="button" aria-label="Cancelar edição do nome" onClick={cancelarEdicaoNomeJogo}>
                                <X size={15} aria-hidden="true" />
                              </button>
                            </span>
                          </div>
                        ) : (
                          <>
                            <label className="jogo-opcao legado selecionado">
                              <input
                                type="checkbox"
                                checked
                                disabled={jogoEditando !== null}
                                onChange={() => alternarJogo(jogo)}
                              />
                              <Gamepad2 className="jogo-marca-generica" size={19} aria-hidden="true" />
                              <span>{jogo}</span>
                            </label>
                            <button
                              className="jogo-editar"
                              type="button"
                              aria-label={`Editar nome de ${jogo}`}
                              disabled={jogoEditando !== null}
                              onClick={() => iniciarEdicaoJogo(index, jogo)}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                </div>
              </fieldset>
            </div>
            {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
            <div className="acoes">
              <button className="btn" type="button" onClick={() => setEditor(null)} disabled={salvando}>Cancelar</button>
              <button className="btn vermelho" type="submit" disabled={salvando || jogoEditando !== null}>
                {salvando ? <Power size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                {salvando ? 'Salvando…' : 'Salvar console'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {loading ? <p className="vazio">Carregando consoles…</p> : null}
      {!loading && consolesFiltrados.length ? (
        <div className="computadores-grade">
          {consolesFiltrados
            .slice()
            .sort((a, b) => a.console_number - b.console_number)
            .map((consoleItem) => (
              <article className={`computador-card${consoleItem.active ? '' : ' inativo'}`} key={consoleItem.id}>
                <div className="computador-card-topo">
                  <span className="computador-icon console-icon" aria-hidden="true"><Gamepad2 size={20} /></span>
                  <div>
                    <h3>PS5 {consoleItem.console_number}</h3>
                    <span className="computador-classificacao console-classificacao">PlayStation 5</span>
                    {!consoleItem.active ? <small>Inativo</small> : null}
                  </div>
                </div>
                <h4><Gamepad2 size={15} aria-hidden="true" />Jogos instalados</h4>
                {consoleItem.games?.length ? (
                  <ul className="jogos-lista">
                    {consoleItem.games.map((jogo) => (
                      <li key={jogo}><Gamepad2 size={14} aria-hidden="true" /><span>{jogo}</span></li>
                    ))}
                  </ul>
                ) : <p className="vazio">Nenhum jogo cadastrado.</p>}
                {consoleItem.notes ? <p className="console-notas">{consoleItem.notes}</p> : null}
                <div className="card-acoes">
                  <button className="btn" type="button" onClick={() => iniciarEdicao(consoleItem)} disabled={salvando}>
                    Editar
                  </button>
                  <button className="btn" type="button" onClick={() => duplicar(consoleItem)} disabled={salvando}>
                    <Copy size={15} aria-hidden="true" />Duplicar
                  </button>
                  <button
                    className={`btn${consoleItem.active ? ' perigo' : ''}`}
                    type="button"
                    onClick={() => alternarAtivo(consoleItem)}
                    disabled={salvando}
                  >
                    <Power size={15} aria-hidden="true" />{consoleItem.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button className="btn perigo" type="button" onClick={() => remover(consoleItem)} disabled={salvando}>
                    <Trash2 size={15} aria-hidden="true" />Excluir
                  </button>
                </div>
              </article>
            ))}
        </div>
      ) : null}
      {!loading && consoles.length > 0 && !consolesFiltrados.length ? (
        <p className="vazio">Nenhum console corresponde aos filtros.</p>
      ) : null}
      {!loading && !consoles.length ? <p className="vazio">Nenhum PS5 cadastrado.</p> : null}
    </section>
  );
}
