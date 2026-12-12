import { useState } from 'react';
import { br, moeda } from '../lib/dates';
import { AppointmentAttachmentList } from './AppointmentAttachmentList';

export function DetailPanel({ itens, data, canEdit, onEdit, onDelete }) {
  const [confirmar, setConfirmar] = useState(null);

  let corpo;
  if (!data) {
    corpo = <p className="vazio">Clique em um dia ou compromisso para ver os detalhes.</p>;
  } else if (!itens.length) {
    corpo = <p className="vazio">Sem compromissos em {br(data)}.</p>;
  } else {
    corpo = itens.map((item) => {
      const pendente = Math.max(0, Number(item.total) - Number(item.pago));
      const maquinas = (item.maquinas || []).join(' / ') || '—';
      return (
        <article className={`card ${item.tipo}`} key={item.id}>
          <span className={`selo ${item.tipo}`}>
            {item.tipo === 'corujao' ? 'Corujão' : 'Reserva comum'}
          </span>
          <dl>
            <dt>Cliente</dt>
            <dd>{item.cliente}</dd>
            <dt>Telefone</dt>
            <dd>{item.tel}</dd>
            <dt>Data</dt>
            <dd>{br(item.data)}{item.tipo === 'corujao' ? ' · 22h às 5h' : ''}</dd>
            <dt>Máquinas</dt>
            <dd>{maquinas}</dd>
            <dt>Observação</dt>
            <dd>{item.obs || '—'}</dd>
            {item.attachments?.length ? (
              <>
                <dt>Anexos</dt>
                <dd><AppointmentAttachmentList attachments={item.attachments} /></dd>
              </>
            ) : null}
            <dt>Resp. reserva</dt>
            <dd>{item.resp}</dd>
          </dl>
          <div className="valores">
            <div><span>Total</span><strong>{moeda(item.total)}</strong></div>
            <div><span>Pago</span><strong>{moeda(item.pago)}</strong></div>
            <div className={pendente > 0 ? 'pend' : ''}><span>Pendente</span><strong>{moeda(pendente)}</strong></div>
          </div>
          {canEdit ? (
            confirmar === item.id ? (
              <div className="confirma">
                <p>Remover este agendamento?</p>
                <button className="btn vermelho" type="button" onClick={() => onDelete(item.id)}>Remover</button>
                <button className="btn" type="button" onClick={() => setConfirmar(null)}>Cancelar</button>
              </div>
            ) : (
              <div className="card-acoes">
                <button className="btn" type="button" onClick={() => onEdit(item)}>Editar</button>
                <button className="btn perigo" type="button" onClick={() => setConfirmar(item.id)}>Remover</button>
              </div>
            )
          ) : null}
        </article>
      );
    });
  }

  return (
    <section className="painel det" id="detalhe" aria-label="Detalhamento">
      <h2>Detalhamento</h2>
      {corpo}
    </section>
  );
}
