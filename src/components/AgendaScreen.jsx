import { useCallback, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useAgenda } from '../agenda/useAgenda';
import { iso } from '../lib/dates';
import { CalendarPanel } from './CalendarPanel';
import { SchedulePanel } from './SchedulePanel';
import { DetailPanel } from './DetailPanel';
import { AppointmentForm } from './AppointmentForm';

function revelarDetalhe() {
  if (window.innerWidth > 980) return;
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('detalhe')?.scrollIntoView({
    behavior: reduzir ? 'auto' : 'smooth',
    block: 'start',
  });
}

export function AgendaScreen({ modo }) {
  const { user, logout } = useAuth();
  const { eventos, escala, salvar, remover, definirTurno } = useAgenda();
  const canEdit = modo === 'crud' && user.role === 'admin';
  const agora = new Date();
  const [ano, setAno] = useState(agora.getFullYear());
  const [mes, setMes] = useState(agora.getMonth());
  const [sel, setSel] = useState(null);
  const [foco, setFoco] = useState(null);
  const [formAberto, setFormAberto] = useState(null);

  const fecharForm = useCallback(() => setFormAberto(null), []);

  function mesAnterior() {
    if (mes === 0) {
      setAno((atual) => atual - 1);
      setMes(11);
      return;
    }
    setMes((atual) => atual - 1);
  }

  function mesSeguinte() {
    if (mes === 11) {
      setAno((atual) => atual + 1);
      setMes(0);
      return;
    }
    setMes((atual) => atual + 1);
  }

  function selecionarDia(data) {
    setSel(data);
    setFoco({ data, id: null });
    revelarDetalhe();
  }

  function selecionarEvento(evento) {
    const [y, m] = evento.data.split('-');
    setAno(Number(y));
    setMes(Number(m) - 1);
    setSel(evento.data);
    setFoco({ data: evento.data, id: evento.id });
    revelarDetalhe();
  }

  function abrirNovo() {
    if (!canEdit) return;
    setFormAberto({
      tipo: 'corujao',
      data: sel || iso(ano, mes, 1),
      resp: undefined,
    });
  }

  function abrirEdicao(evento) {
    if (!canEdit) return;
    setFormAberto(evento);
  }

  function salvarForm(dados) {
    if (!canEdit) return;
    const registro = salvar(dados);
    const [y, m] = registro.data.split('-');
    setAno(Number(y));
    setMes(Number(m) - 1);
    setSel(registro.data);
    setFoco({ data: registro.data, id: registro.id });
    setFormAberto(null);
    revelarDetalhe();
  }

  function excluir(id) {
    if (!canEdit) return;
    remover(id);
    setFoco((atual) => (atual ? { data: atual.data, id: null } : atual));
  }

  const itens = foco
    ? eventos.filter((item) => item.data === foco.data && (foco.id == null || item.id === foco.id))
    : null;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="marca-bloco">
          <span className="marca" aria-hidden="true">LH</span>
          <div className="titulos">
            <h1>Agenda Lan House</h1>
            <p>{canEdit ? 'Cadastro, edição e remoção de agendamentos' : 'Consulta da agenda e da escala'}</p>
          </div>
        </div>
        <div className="sessao-usuario">
          <div>
            <strong>{user.nome}</strong>
            <span className={`papel ${user.role}`}>{canEdit ? 'Administrador' : 'Visualização'}</span>
          </div>
          <button className="btn" type="button" onClick={logout}>Sair</button>
        </div>
      </header>

      <div className="app-grid">
        <CalendarPanel
          ano={ano}
          mes={mes}
          sel={sel}
          eventos={eventos}
          canEdit={canEdit}
          onPrev={mesAnterior}
          onNext={mesSeguinte}
          onSelectDay={selecionarDia}
          onSelectEvent={selecionarEvento}
          onNovo={abrirNovo}
        />
        <div className="col-dir">
          <SchedulePanel escala={escala} canEdit={canEdit} onChange={canEdit ? definirTurno : undefined} />
          <DetailPanel
            itens={itens || []}
            data={foco?.data || null}
            canEdit={canEdit}
            onEdit={abrirEdicao}
            onDelete={excluir}
          />
        </div>
      </div>

      {formAberto ? (
        <AppointmentForm
          key={formAberto.id ?? `novo-${formAberto.data}`}
          inicial={formAberto}
          onCancel={fecharForm}
          onSave={salvarForm}
        />
      ) : null}
    </div>
  );
}
