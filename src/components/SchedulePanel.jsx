import { DIAS_CURTOS, FUNC, ORDEM_SEMANA, TURNO_FIM, TURNOS_SEMANA } from '../lib/constants';

export function SchedulePanel({ escala, canEdit, onChange }) {
  return (
    <section className="painel escala-painel" aria-label="Escala">
      <h2>Escala da semana</h2>
      <p className="nota">
        {canEdit
          ? 'Segunda a quarta têm três turnos. De quinta a domingo, turno único.'
          : 'Quadro fixo da semana. Somente a gestão altera os nomes.'}
      </p>
      <div className="escala">
        {ORDEM_SEMANA.map((dia) => {
          const turnos = dia >= 1 && dia <= 3 ? TURNOS_SEMANA : TURNO_FIM;
          return (
            <div className="lin" key={dia}>
              <b>{DIAS_CURTOS[dia]}</b>
              <div className="turnos">
                {turnos.map(([nome, hora], indice) => {
                  const chave = `${dia}-${indice}`;
                  const atual = escala[chave] || FUNC[0];
                  const opcoes = FUNC.includes(atual) ? FUNC : [atual, ...FUNC];
                  return (
                    <label key={chave}>
                      <span>{nome} · {hora}</span>
                      {canEdit ? (
                        <select value={atual} onChange={(event) => onChange(chave, event.target.value)}>
                          {opcoes.map((nomeFunc) => (
                            <option key={nomeFunc} value={nomeFunc}>{nomeFunc}</option>
                          ))}
                        </select>
                      ) : (
                        <strong className="turno-fixo">{atual}</strong>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
