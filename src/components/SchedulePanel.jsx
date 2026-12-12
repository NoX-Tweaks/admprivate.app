import { DIAS_CURTOS, ORDEM_SEMANA, TURNOS_FIXOS } from '../lib/constants';
import { brCurta, dataDaSemana, inicioSemanaIso } from '../lib/dates';

function horaCurta(value) {
  return value?.slice(0, 5) || '';
}

export function SchedulePanel({ escala, funcionarios, canEdit, onChange }) {
  const nomesAtivos = funcionarios.filter((item) => item.active).map((item) => item.name);
  const semana = inicioSemanaIso();
  const escalaDaSemana = escala.filter((turno) => turno.week_start === semana);
  return (
    <section className="painel escala-painel" aria-label="Escala">
      <h2>Escala de {brCurta(semana)} a {brCurta(dataDaSemana(semana, 0))}</h2>
      <p className="nota">
        {canEdit
          ? 'Os horários são configurados pela gestão. Selecione um responsável para cada turno.'
          : 'Horários e responsáveis definidos pela gestão.'}
      </p>
      <div className="escala">
        {ORDEM_SEMANA.map((dia) => {
          const turnosDoDia = escalaDaSemana
            .filter((turno) => turno.day === dia)
            .sort((a, b) => a.shift - b.shift);
          return (
            <div className="lin" key={dia}>
              <b>{DIAS_CURTOS[dia]}</b>
              <div className="turnos">
                {turnosDoDia.length ? turnosDoDia.map((turno) => {
                  const atual = turno.employee_name || '';
                  const opcoes = [...new Set([...nomesAtivos, ...(atual ? [atual] : [])])];
                  const inicio = horaCurta(turno.start_time);
                  const termino = horaCurta(turno.end_time);
                  return (
                    <label className="turno-resumo" key={`${dia}-${turno.shift}`}>
                      <span>
                        <strong>{TURNOS_FIXOS[turno.shift]?.name || turno.shift_name}</strong>
                        <small>{inicio}–{termino}{termino < inicio ? ' · dia seguinte' : ''}</small>
                      </span>
                      {canEdit ? (
                        <select
                          value={atual}
                          onChange={(event) => onChange(semana, dia, turno.shift, event.target.value).catch(() => {})}
                        >
                          <option value="">Não atribuído</option>
                          {opcoes.map((username) => <option key={username} value={username}>{username}</option>)}
                        </select>
                      ) : (
                        <strong className="turno-fixo">{atual || 'Sem responsável atribuído'}</strong>
                      )}
                    </label>
                  );
                }) : <span className="turno-sem-configuracao">Sem turnos configurados</span>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
