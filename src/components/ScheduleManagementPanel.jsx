import { useState } from 'react';
import { DIAS, ORDEM_SEMANA, TURNOS_FIXOS } from '../lib/constants';
import { brCurta, dataDaSemana, inicioSemanaIso } from '../lib/dates';

function horaCurta(value) {
  return value?.slice(0, 5) || '';
}

export function ScheduleManagementPanel({ turnos, funcionarios, onSave, onDelete }) {
  const [semana, setSemana] = useState(() => inicioSemanaIso());
  const [editor, setEditor] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erroLocal, setErroLocal] = useState('');
  const turnosDaSemana = turnos.filter((turno) => turno.week_start === semana);

  function novoTurno(dia, shift) {
    setErroLocal('');
    const fixo = TURNOS_FIXOS[shift];
    setEditor({
      week_start: semana,
      day: dia,
      shift,
      shift_name: fixo.name,
      start_time: '',
      end_time: '',
      employee_name: '',
    });
  }

  function editarTurno(turno) {
    setErroLocal('');
    setEditor({
      ...turno,
      start_time: horaCurta(turno.start_time),
      end_time: horaCurta(turno.end_time),
      employee_name: turno.employee_name || '',
    });
  }

  async function salvar(event) {
    event.preventDefault();
    setErroLocal('');
    if (!editor.start_time || !editor.end_time || editor.start_time === editor.end_time) {
      setErroLocal('Informe horários diferentes de início e término.');
      return;
    }

    setSalvando(true);
    try {
      await onSave({
        ...editor,
        shift_name: TURNOS_FIXOS[editor.shift].name,
        employee_name: editor.employee_name || null,
      });
      setEditor(null);
    } catch {
      // O erro detalhado fica visível no aviso global da tela.
    } finally {
      setSalvando(false);
    }
  }

  async function remover(turno) {
    const nome = TURNOS_FIXOS[turno.shift].name;
    if (!window.confirm(`Remover ${nome} de ${DIAS[turno.day]} desta semana?`)) return;
    try {
      await onDelete(turno.week_start, turno.day, turno.shift);
      if (editor?.day === turno.day && editor?.shift === turno.shift) setEditor(null);
    } catch {
      // O erro detalhado fica visível no aviso global da tela.
    }
  }

  function alterarSemana(value) {
    if (!value) return;
    setSemana(inicioSemanaIso(value));
    setEditor(null);
    setErroLocal('');
  }

  return (
    <section className="painel gestao-painel escala-gestao" aria-label="Gerenciamento da escala">
      <div className="lista-topo escala-semana-topo">
        <div>
          <h2>Escala semanal</h2>
          <p>Configure os horários e responsáveis para cada semana. O Corujão pode ser incluído somente nos dias necessários.</p>
        </div>
        <label className="campo escala-semana-campo">
          Semana a gerenciar
          <input
            type="date"
            value={semana}
            onChange={(event) => alterarSemana(event.target.value)}
            aria-label="Escolher uma data da semana a gerenciar"
          />
          <small>Semana de {brCurta(semana)} a {brCurta(dataDaSemana(semana, 0))}</small>
        </label>
      </div>

      {erroLocal ? <p className="erro-form" role="alert">{erroLocal}</p> : null}
      <div className="dias-gestao-escala">
        {ORDEM_SEMANA.map((dia) => {
          const turnosDoDia = turnosDaSemana.filter((turno) => turno.day === dia);
          const corujao = turnosDoDia.find((turno) => turno.shift === 3);
          const editorNesteDia = editor?.week_start === semana && editor?.day === dia;
          return (
            <section className="dia-gestao-escala" key={dia} aria-label={`Turnos de ${DIAS[dia]}`}>
              <div className="lista-topo dia-gestao-topo">
                <h3>{DIAS[dia]}</h3>
                <small>{brCurta(dataDaSemana(semana, dia))}</small>
              </div>

              {editorNesteDia ? (
                <form className="cadastro-form turno-form" onSubmit={salvar}>
                  <h4>{TURNOS_FIXOS[editor.shift].name}</h4>
                  <div className="duo">
                    <label className="campo">
                      Início
                      <input
                        type="time"
                        required
                        value={editor.start_time}
                        onChange={(event) => setEditor((atual) => ({ ...atual, start_time: event.target.value }))}
                      />
                    </label>
                    <label className="campo">
                      Término
                      <input
                        type="time"
                        required
                        value={editor.end_time}
                        onChange={(event) => setEditor((atual) => ({ ...atual, end_time: event.target.value }))}
                      />
                    </label>
                  </div>
                  <label className="campo">
                    Responsável
                    <select
                      value={editor.employee_name}
                      onChange={(event) => setEditor((atual) => ({ ...atual, employee_name: event.target.value }))}
                    >
                      <option value="">Não atribuído</option>
                      {funcionarios.map((funcionario) => (
                        <option key={funcionario.id} value={funcionario.name}>{funcionario.name}</option>
                      ))}
                      {editor.employee_name && !funcionarios.some((item) => item.name === editor.employee_name) ? (
                        <option value={editor.employee_name}>{editor.employee_name}</option>
                      ) : null}
                    </select>
                  </label>
                  <div className="acoes">
                    <button className="btn" type="button" onClick={() => setEditor(null)} disabled={salvando}>
                      Cancelar
                    </button>
                    <button className="btn vermelho" type="submit" disabled={salvando}>
                      {salvando ? 'Salvando…' : 'Salvar turno'}
                    </button>
                  </div>
                </form>
              ) : null}

              <ul className="lista lista-turnos">
                {TURNOS_FIXOS.slice(0, 3).map(({ shift, name }) => {
                  const turno = turnosDoDia.find((item) => item.shift === shift);
                  return (
                    <li className="turno-item" key={shift}>
                      {turno ? (
                        <>
                          <div>
                            <strong>{name}</strong>
                            <span>
                              {horaCurta(turno.start_time)}–{horaCurta(turno.end_time)}
                              {turno.end_time < turno.start_time ? ' · dia seguinte' : ''}
                            </span>
                            <small>{turno.employee_name || 'Sem responsável atribuído'}</small>
                          </div>
                          <div className="card-acoes">
                            <button className="btn" type="button" onClick={() => editarTurno(turno)}>Editar</button>
                            <button className="btn perigo" type="button" onClick={() => remover(turno)}>Remover</button>
                          </div>
                        </>
                      ) : (
                        <>
                          <strong>{name}</strong>
                          <button
                            className="btn"
                            type="button"
                            onClick={() => novoTurno(dia, shift)}
                            disabled={editorNesteDia}
                          >
                            Configurar
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
                <li className="turno-item turno-corujao">
                  <label className="campo checkbox-corujao">
                    <input
                      type="checkbox"
                      checked={Boolean(corujao || (editorNesteDia && editor.shift === 3))}
                      onChange={(event) => {
                        if (event.target.checked) {
                          novoTurno(dia, 3);
                        } else if (corujao) {
                          remover(corujao);
                        } else {
                          setEditor(null);
                        }
                      }}
                      disabled={salvando || (editorNesteDia && editor.shift !== 3)}
                    />
                    Incluir Corujão neste dia
                  </label>
                  {corujao ? (
                    <div className="card-acoes">
                      <span>{horaCurta(corujao.start_time)}–{horaCurta(corujao.end_time)}</span>
                      <button className="btn" type="button" onClick={() => editarTurno(corujao)}>Editar</button>
                      <button className="btn perigo" type="button" onClick={() => remover(corujao)}>Remover</button>
                    </div>
                  ) : null}
                </li>
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
