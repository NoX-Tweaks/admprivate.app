import { DIAS_CURTOS, MESES } from '../lib/constants';
import { brCurta, hojeIso, iso, montarDias, prefixoMes } from '../lib/dates';

export function CalendarPanel({
  ano,
  mes,
  sel,
  eventos,
  canEdit,
  onPrev,
  onNext,
  onSelectDay,
  onSelectEvent,
  onNovo,
}) {
  const hoje = hojeIso();
  const dias = montarDias(ano, mes);
  const doMes = eventos
    .filter((item) => item.data.startsWith(prefixoMes(ano, mes)))
    .sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);
  const contagem = doMes.length === 1
    ? '1 compromisso neste mês'
    : `${doMes.length} compromissos neste mês`;

  return (
    <section className="painel esq" aria-label="Calendário">
      <header className="topo">
        <button className="nav" type="button" onClick={onPrev} aria-label="Mês anterior">‹</button>
        <h2>{MESES[mes]} {ano}</h2>
        <button className="nav" type="button" onClick={onNext} aria-label="Próximo mês">›</button>
        {canEdit ? (
          <button className="btn vermelho" type="button" onClick={onNovo}>+ Agendar</button>
        ) : null}
      </header>

      <div className="grade" aria-label={`${MESES[mes]} de ${ano}`}>
        {DIAS_CURTOS.map((dia) => <div className="dsem" key={dia}>{dia}</div>)}
        {dias.map((dia, indice) => {
          if (!dia) return <div className="dia vz" key={`vazio-${indice}`} />;
          const chave = iso(ano, mes, dia);
          const doDia = eventos.filter((item) => item.data === chave);
          const classes = ['dia'];
          if (chave === hoje) classes.push('hoje');
          if (chave === sel) classes.push('sel');
          return (
            <button
              key={chave}
              type="button"
              className={classes.join(' ')}
              onClick={() => onSelectDay(chave)}
              aria-current={chave === hoje ? 'date' : undefined}
              aria-pressed={chave === sel}
            >
              <span>{dia}</span>
              <span className="pts">
                {doDia.map((item) => (
                  <span key={item.id} className={`pt ${item.tipo === 'corujao' ? 'v' : 'a'}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="legenda">
        <span><i className="pt v" /> Corujão</span>
        <span><i className="pt a" /> Reserva comum</span>
      </div>

      <div className="lista-topo">
        <h3>Compromissos do mês</h3>
        <p>{contagem}</p>
      </div>
      <ul className="lista">
        {doMes.length ? doMes.map((item) => (
          <li key={item.id}>
            <button className={`item ${item.tipo}`} type="button" onClick={() => onSelectEvent(item)}>
              <time dateTime={item.data}>{brCurta(item.data)}</time>
              <span className="item-corpo">
                <strong>{item.cliente}</strong>
                <small>
                  {item.tipo === 'corujao' ? 'Corujão' : 'Reserva'}
                  {' · '}
                  {(item.maquinas || []).join(', ') || 'Sem máquina'}
                </small>
              </span>
            </button>
          </li>
        )) : <li className="vazio">Nenhum compromisso neste mês.</li>}
      </ul>
    </section>
  );
}
