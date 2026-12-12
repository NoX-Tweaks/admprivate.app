import { useEffect, useId, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  Cpu,
  Filter,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Monitor,
  Pencil,
  Plus,
  Power,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { JOGOS_CATALOGO } from '../lib/games';

const ESPECIFICACOES = [
  { key: 'processor', label: 'Processador', placeholder: 'Ex.: Intel Core i5-12400F', icon: Cpu },
  { key: 'gpu', label: 'Placa de vídeo (GPU)', placeholder: 'Ex.: NVIDIA GeForce RTX 4060', icon: Monitor },
  { key: 'ram', label: 'Memória RAM', placeholder: 'Ex.: 16 GB DDR4 3200 MHz', icon: MemoryStick },
  { key: 'storage', label: 'Armazenamento', placeholder: 'Ex.: SSD NVMe 1 TB', icon: HardDrive },
  { key: 'motherboard', label: 'Placa-mãe', placeholder: 'Fabricante e modelo', icon: Cpu },
  { key: 'operating_system', label: 'Sistema operacional', placeholder: 'Ex.: Windows 11 Pro', icon: Monitor },
];

function camposVazios() {
  return {
    ...Object.fromEntries(ESPECIFICACOES.map(({ key }) => [key, ''])),
    classification: 'Gamer',
  };
}

function normalizarJogos(jogos) {
  return Array.isArray(jogos) ? jogos : [];
}

function LogoJogo({ jogo }) {
  const conhecido = JOGOS_CATALOGO.find((item) => item.name === jogo);
  const mark = conhecido?.mark || jogo.slice(0, 3).toUpperCase();
  const accent = conhecido?.accent || '#d8d8dc';
  return (
    <span className="jogo-marca" style={{ '--jogo-accento': accent }} aria-hidden="true">
      <Gamepad2 size={12} />
      <b>{mark}</b>
    </span>
  );
}

export function ComputerManagementPanel({ computadores, onSave, onDelete }) {
  const [editor, setEditor] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erroLocal, setErroLocal] = useState('');
  const [jogoEditando, setJogoEditando] = useState(null);
  const [filtroClassificacao, setFiltroClassificacao] = useState('todas');
  const [filtroJogo, setFiltroJogo] = useState('todos');
  const [filtroAtividade, setFiltroAtividade] = useState('todos');
  const modalAberto = editor !== null;
  const tituloId = useId();
  const proximoNumero = computadores.reduce(
    (maior, computador) => Math.max(maior, computador.machine_number),
    0,
  ) + 1;
  const jogosDisponiveis = [...new Set([
    ...JOGOS_CATALOGO.map((jogo) => jogo.name),
    ...computadores.flatMap((computador) => computador.games || []),
  ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const computadoresFiltrados = computadores
    .filter((computador) => filtroClassificacao === 'todas'
      || (computador.classification || 'Gamer') === filtroClassificacao)
    .filter((computador) => filtroJogo === 'todos' || computador.games?.includes(filtroJogo))
    .filter((computador) => filtroAtividade === 'todos'
      || (filtroAtividade === 'ativos' ? computador.active : !computador.active));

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

  function iniciarEdicao(computador = null) {
    setErroLocal('');
    setJogoEditando(null);
    setEditor(computador
      ? {
        ...camposVazios(),
        ...computador,
        classification: computador.classification || 'Gamer',
        games: normalizarJogos(computador.games),
      }
      : { ...camposVazios(), machine_number: proximoNumero, games: [], active: true });
  }

  function iniciarEdicaoJogo(index, nome) {
    setErroLocal('');
    setJogoEditando({ index, nome });
  }

  function cancelarEdicaoNomeJogo() {
    setJogoEditando(null);
    setErroLocal('');
  }

  function aplicarNomeJogo() {
    const nome = jogoEditando.nome.trim();
    if (!nome) {
      setErroLocal('O nome do jogo não pode ficar vazio.');
      return;
    }
    if (editor.games.some((jogo, index) => (
      index !== jogoEditando.index
      && jogo.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR')
    ))) {
      setErroLocal('Esse nome já está sendo usado nesta máquina.');
      return;
    }
    setEditor((atual) => ({
      ...atual,
      games: atual.games.map((jogo, index) => (index === jogoEditando.index ? nome : jogo)),
    }));
    setJogoEditando(null);
    setErroLocal('');
  }

  function alternarJogo(nome) {
    setJogoEditando(null);
    setErroLocal('');
    setEditor((atual) => ({
      ...atual,
      games: atual.games.includes(nome)
        ? atual.games.filter((item) => item !== nome)
        : [...atual.games, nome],
    }));
  }

  async function salvar(event) {
    event.preventDefault();
    setErroLocal('');
    if (jogoEditando) {
      setErroLocal('Aplique ou cancele a edição do nome do jogo antes de salvar a máquina.');
      return;
    }
    const numero = Number(editor.machine_number);
    if (!Number.isInteger(numero) || numero < 1) {
      setErroLocal('Informe uma numeração inteira maior que zero.');
      return;
    }
    const jogos = [...new Set(editor.games)];

    setSalvando(true);
    try {
      await onSave({
        ...(editor.id ? { id: editor.id } : {}),
        machine_number: numero,
        classification: editor.classification,
        ...Object.fromEntries(ESPECIFICACOES.map(({ key }) => [key, editor[key].trim()])),
        games: jogos,
        active: editor.active,
      });
      setEditor(null);
    } catch (error) {
      setErroLocal(`Não foi possível salvar o computador: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function duplicar(computador) {
    setErroLocal('');
    setSalvando(true);
    try {
      await onSave({
        machine_number: proximoNumero,
        classification: computador.classification || 'Gamer',
        ...Object.fromEntries(ESPECIFICACOES.map(({ key }) => [key, computador[key] || ''])),
        games: [...(computador.games || [])],
        active: true,
      });
    } catch (error) {
      setErroLocal(`Não foi possível duplicar o computador: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(computador) {
    setErroLocal('');
    setSalvando(true);
    try {
      await onSave({ ...computador, active: !computador.active });
    } catch (error) {
      setErroLocal(`Não foi possível atualizar o computador: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function remover(computador) {
    if (!window.confirm(`Excluir o computador ${computador.machine_number}?`)) return;
    setErroLocal('');
    setSalvando(true);
    try {
      await onDelete(computador.id);
    } catch (error) {
      setErroLocal(`Não foi possível excluir o computador: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="painel gestao-painel computadores-painel" aria-label="Gestão de computadores">
      <div className="lista-topo computador-cabecalho">
        <div>
          <span className="computador-sobretitulo"><Monitor size={14} aria-hidden="true" />INVENTÁRIO</span>
          <h2>Computadores</h2>
          <p>Especificações e jogos instalados por máquina.</p>
        </div>
        <button className="btn vermelho" type="button" onClick={() => iniciarEdicao()} disabled={salvando}>
          <Plus size={16} aria-hidden="true" />Adicionar computador
        </button>
      </div>

      {erroLocal ? <p className="erro-form" role="alert">{erroLocal}</p> : null}
      <div className="computador-filtros" aria-label="Filtros de computadores">
        <label className="campo">
          <span><Filter size={14} aria-hidden="true" />Classificação</span>
          <select value={filtroClassificacao} onChange={(event) => setFiltroClassificacao(event.target.value)}>
            <option value="todas">Todas as classificações</option>
            <option value="Pro">PC Pro</option>
            <option value="Gamer">Gamer</option>
          </select>
        </label>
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
      {editor ? (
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
                {editor.id ? <Pencil size={19} aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}
                {editor.id ? 'Editar computador' : 'Adicionar computador'}
              </h2>
              <button
                className="btn"
                type="button"
                aria-label="Fechar edição do computador"
                onClick={() => setEditor(null)}
                disabled={salvando}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="computador-modal-grade">
              <label className="campo computador-numero">
                Número da máquina
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editor.machine_number}
                  onChange={(event) => setEditor((atual) => ({ ...atual, machine_number: event.target.value }))}
                />
              </label>
              <label className="campo">
                Classificação
                <select
                  required
                  value={editor.classification}
                  onChange={(event) => setEditor((atual) => ({ ...atual, classification: event.target.value }))}
                >
                  <option value="Pro">PC Pro</option>
                  <option value="Gamer">Gamer</option>
                </select>
              </label>
              <div className="computador-editor-grade">
                {ESPECIFICACOES.map(({ key, label, placeholder, icon: Icon }) => (
                  <label className="campo computador-campo" key={key}>
                    <span><Icon size={15} aria-hidden="true" />{label}</span>
                    <input
                      maxLength="120"
                      placeholder={placeholder}
                      value={editor[key] || ''}
                      onChange={(event) => setEditor((atual) => ({ ...atual, [key]: event.target.value }))}
                    />
                  </label>
                ))}
              </div>
              <fieldset className="jogos-selecao">
                <legend><Gamepad2 size={16} aria-hidden="true" />Jogos instalados</legend>
                <p className="jogos-ajuda">Selecione os jogos instalados. Use o lápis para editar um nome.</p>
                <div className="jogos-opcoes">
                  {JOGOS_CATALOGO.map((jogo) => {
                    const index = editor.games.indexOf(jogo.name);
                    return (
                      <div className="jogo-opcao-linha" key={jogo.name}>
                        {jogoEditando?.index === index && index !== -1 ? (
                          <div className="jogo-opcao jogo-opcao-editor">
                            <LogoJogo jogo={jogo.name} />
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
                                onChange={() => alternarJogo(jogo.name)}
                              />
                              <LogoJogo jogo={jogo.name} />
                              <span>{jogo.name}</span>
                            </label>
                            {index !== -1 ? (
                              <button
                                className="jogo-editar"
                                type="button"
                                aria-label={`Editar nome de ${jogo.name}`}
                                disabled={jogoEditando !== null}
                                onClick={() => iniciarEdicaoJogo(index, jogo.name)}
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
                    .map((nome, index) => ({ nome, index: editor.games.indexOf(nome) }))
                    .filter(({ nome }) => !JOGOS_CATALOGO.some((jogo) => jogo.name === nome))
                    .map(({ nome, index }) => (
                      <div className="jogo-opcao-linha" key={nome}>
                        {jogoEditando?.index === index ? (
                          <div className="jogo-opcao jogo-opcao-editor legado">
                            <LogoJogo jogo={nome} />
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
                                onChange={() => alternarJogo(nome)}
                              />
                              <LogoJogo jogo={nome} />
                              <span>{nome}</span>
                            </label>
                            <button
                              className="jogo-editar"
                              type="button"
                              aria-label={`Editar nome de ${nome}`}
                              disabled={jogoEditando !== null}
                              onClick={() => iniciarEdicaoJogo(index, nome)}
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
            {erroLocal ? <p className="erro-form" role="alert">{erroLocal}</p> : null}
            <div className="acoes">
              <button className="btn" type="button" onClick={() => setEditor(null)} disabled={salvando}>
                Cancelar
              </button>
              <button className="btn vermelho" type="submit" disabled={salvando || jogoEditando !== null}>
                {salvando ? <Power size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                {salvando ? 'Salvando…' : 'Salvar computador'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {computadoresFiltrados.length ? (
        <div className="computadores-grade">
          {computadoresFiltrados
            .slice()
            .sort((a, b) => a.machine_number - b.machine_number)
            .map((computador) => {
              const especificacoes = ESPECIFICACOES.filter(({ key }) => computador[key]);
              return (
                <article className={`computador-card${computador.active ? '' : ' inativo'}`} key={computador.id}>
                  <div className="computador-card-topo">
                    <span className="computador-icon" aria-hidden="true"><Monitor size={20} /></span>
                    <div>
                      <h3>Computador {computador.machine_number}</h3>
                      <span className={`computador-classificacao ${(computador.classification || 'Gamer').toLowerCase()}`}>
                        <BadgeCheck size={13} aria-hidden="true" />{computador.classification || 'Gamer'}
                      </span>
                      {!computador.active ? <small>Inativo</small> : null}
                    </div>
                  </div>
                  <h4>Especificações</h4>
                  {especificacoes.length ? (
                    <dl className="computador-specs">
                      {especificacoes.map(({ key, label, icon: Icon }) => (
                        <div key={key}>
                          <dt><Icon size={13} aria-hidden="true" />{label}</dt>
                          <dd>{computador[key]}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="vazio">Especificações não cadastradas.</p>
                  )}
                  <h4><Gamepad2 size={15} aria-hidden="true" />Jogos instalados</h4>
                  {computador.games?.length ? (
                    <ul className="jogos-lista">
                      {computador.games.map((jogo) => (
                        <li key={jogo}><LogoJogo jogo={jogo} /><span>{jogo}</span></li>
                      ))}
                    </ul>
                  ) : (
                    <p className="vazio">Nenhum jogo cadastrado.</p>
                  )}
                  <div className="card-acoes">
                    <button className="btn" type="button" onClick={() => iniciarEdicao(computador)} disabled={salvando}>
                      <Pencil size={15} aria-hidden="true" />Editar
                    </button>
                    <button className="btn" type="button" onClick={() => duplicar(computador)} disabled={salvando}>
                      <Copy size={15} aria-hidden="true" />Duplicar
                    </button>
                    <button
                      className={`btn${computador.active ? ' perigo' : ''}`}
                      type="button"
                      onClick={() => alternarAtivo(computador)}
                      disabled={salvando}
                    >
                      <Power size={15} aria-hidden="true" />{computador.active ? 'Desativar' : 'Ativar'}
                    </button>
                    <button className="btn perigo" type="button" onClick={() => remover(computador)} disabled={salvando}>
                      <Trash2 size={15} aria-hidden="true" />Excluir
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      ) : computadores.length ? (
        <p className="vazio">Nenhum computador corresponde aos filtros selecionados.</p>
      ) : (
        <p className="vazio">Nenhum computador cadastrado.</p>
      )}
    </section>
  );
}
