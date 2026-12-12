import { DIAS_CURTOS, ORDEM_SEMANA, TURNO_FIM, TURNOS_SEMANA } from '../lib/constants';

export function SchedulePanel({ escala, funcionarios, canEdit, onChange }) {
  const nomesAtivos = funcionarios.filter((item) => item.active).map((item) => item.name);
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
                  const atual = escala[chave] || nomesAtivos[0] || '';
                  const opcoes = [...new Set([...nomesAtivos, ...(atual ? [atual] : [])])];
                  return (
                    <label key={chave}>
                      <span>{nome} · {hora}</span>
                      {canEdit ? (
                        <select
                          value={atual}
                          disabled={!opcoes.length}
                          onChange={(event) => onChange(chave, event.target.value).catch(() => {})}
                        >
                          {!opcoes.length ? <option value="">Cadastre um funcionário</option> : null}
                          {opcoes.map((nomeFunc) => (
                            <option key={nomeFunc} value={nomeFunc}>{nomeFunc}</option>
                          ))}
                        </select>
                      ) : (
                        <strong className="turno-fixo">{atual || 'Sem funcionário cadastrado'}</strong>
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
