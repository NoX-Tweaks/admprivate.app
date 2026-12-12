import { useCallback, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useAgenda } from '../agenda/useAgenda';
import { iso } from '../lib/dates';
import { CalendarPanel } from './CalendarPanel';
import { SchedulePanel } from './SchedulePanel';
import { DetailPanel } from './DetailPanel';
import { AppointmentForm } from './AppointmentForm';
import { ManagementPanel } from './ManagementPanel';
import { UserManagementPanel } from './UserManagementPanel';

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
  const {
    eventos,
    escala,
    funcionarios,
    maquinas,
    loading,
    erro,
    salvar,
    remover,
    definirTurno,
    salvarFuncionario,
    salvarMaquina,
  } = useAgenda();
  const canEdit = modo === 'crud' && user.role === 'admin';
  const [aba, setAba] = useState('agenda');
  const [erroSessao, setErroSessao] = useState('');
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

  async function salvarForm(dados) {
    if (!canEdit) return;
    let registro;
    try {
      registro = await salvar(dados);
    } catch {
      return;
    }
    const [y, m] = registro.data.split('-');
    setAno(Number(y));
    setMes(Number(m) - 1);
    setSel(registro.data);
    setFoco({ data: registro.data, id: registro.id });
    setFormAberto(null);
    revelarDetalhe();
  }

  async function excluir(id) {
    if (!canEdit) return;
    try {
      await remover(id);
    } catch {
      return;
    }
    setFoco((atual) => (atual ? { data: atual.data, id: null } : atual));
  }

  async function sair() {
    try {
      await logout();
    } catch (error) {
      setErroSessao(`Não foi possível encerrar a sessão: ${error.message}`);
    }
  }

  const itens = foco
    ? eventos.filter((item) => item.data === foco.data && (foco.id == null || item.id === foco.id))
    : null;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="marca-bloco">
          <span className="marca" aria-hidden="true">BG</span>
          <div className="titulos">
            <h1>Base Gaming</h1>
            <p>{canEdit ? 'Gestão da agenda, equipe e equipamentos' : 'Consulta da agenda e da escala'}</p>
          </div>
        </div>
        {canEdit ? (
          <nav className="nav-abas" aria-label="Seções do sistema">
            <button className={`btn${aba === 'agenda' ? ' selecionado' : ''}`} onClick={() => setAba('agenda')} type="button">Agenda</button>
            <button className={`btn${aba === 'funcionarios' ? ' selecionado' : ''}`} onClick={() => setAba('funcionarios')} type="button">Funcionários</button>
            <button className={`btn${aba === 'maquinas' ? ' selecionado' : ''}`} onClick={() => setAba('maquinas')} type="button">Máquinas</button>
            <button className={`btn${aba === 'usuarios' ? ' selecionado' : ''}`} onClick={() => setAba('usuarios')} type="button">Usuários</button>
          </nav>
        ) : null}
        <div className="sessao-usuario">
          <div>
            <strong>{user.nome}</strong>
            <span className={`papel ${user.role}`}>{canEdit ? 'Administrador' : 'Visualização'}</span>
          </div>
          <button className="btn" type="button" onClick={sair}>Sair</button>
        </div>
      </header>

      {erro || erroSessao ? <p className="erro-form aviso-global" role="alert">{erro || erroSessao}</p> : null}
      {loading ? (
        <main className="painel estado-carregando">Carregando os dados do Supabase…</main>
      ) : aba === 'funcionarios' && canEdit ? (
        <ManagementPanel
          tipo="funcionarios"
          itens={funcionarios}
          onSave={salvarFuncionario}
          onToggle={salvarFuncionario}
        />
      ) : aba === 'maquinas' && canEdit ? (
        <ManagementPanel
          tipo="maquinas"
          itens={maquinas}
          onSave={salvarMaquina}
          onToggle={salvarMaquina}
        />
      ) : aba === 'usuarios' && canEdit ? (
        <UserManagementPanel currentUserId={user.id} />
      ) : (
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
            <SchedulePanel
              escala={escala}
              funcionarios={funcionarios}
              canEdit={canEdit}
              onChange={canEdit ? definirTurno : undefined}
            />
            <DetailPanel
              itens={itens || []}
              data={foco?.data || null}
              canEdit={canEdit}
              onEdit={abrirEdicao}
              onDelete={excluir}
            />
          </div>
        </div>
      )}

      {formAberto ? (
        <AppointmentForm
          key={formAberto.id ?? `novo-${formAberto.data}`}
          inicial={formAberto}
          funcionarios={funcionarios}
          maquinas={maquinas}
          onCancel={fecharForm}
          onSave={salvarForm}
        />
      ) : null}
    </div>
  );
}
