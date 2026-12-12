import { useCallback, useState } from 'react';
import {
  CalendarDays,
  BookOpenText,
  ChevronDown,
  Clock3,
  Gamepad2,
  LogOut,
  Menu,
  Monitor,
  Package,
  Tags,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useAgenda } from '../agenda/useAgenda';
import { iso } from '../lib/dates';
import { CalendarPanel } from './CalendarPanel';
import { SchedulePanel } from './SchedulePanel';
import { ScheduleManagementPanel } from './ScheduleManagementPanel';
import { ComputerManagementPanel } from './ComputerManagementPanel';
import { DetailPanel } from './DetailPanel';
import { AppointmentForm } from './AppointmentForm';
import { ManagementPanel } from './ManagementPanel';
import { UserManagementPanel } from './UserManagementPanel';
import { AccountManagementPanel } from './AccountManagementPanel';
import { ConsoleManagementPanel } from './ConsoleManagementPanel';
import { SaqPanel } from './SaqPanel';
import { InventoryManagementPanel } from './InventoryManagementPanel';
import logoBase from '../../logobase.png';

function revelarDetalhe() {
  if (window.innerWidth > 980) return;
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('detalhe')?.scrollIntoView({
    behavior: reduzir ? 'auto' : 'smooth',
    block: 'start',
  });
}

export function AgendaScreen({ modo }) {
  const {
    user,
    logout,
    atualizarPerfil,
    atualizarEmail,
    atualizarSenha,
    sincronizarPerfil,
  } = useAuth();
  const {
    eventos,
    escala,
    funcionarios,
    maquinas,
    categoriasMaquinas,
    loading,
    erro,
    salvar,
    remover,
    definirTurno,
    sincronizarFuncionario,
    salvarHorario,
    removerHorario,
    salvarMaquina,
    removerMaquina,
    salvarCategoriaMaquina,
  } = useAgenda();
  const canEdit = modo === 'crud' && user.role === 'admin';
  const canManageAppointments = user.role === 'admin' || user.is_employee;
  const canManageComputers = user.role === 'admin' || user.is_operation || user.is_employee;
  const papelDescricao = canEdit
    ? 'Administrador'
    : user.is_employee
      ? 'Funcionário'
      : user.is_operation
        ? 'Operação'
        : 'Visualização';
  const papelClasse = canEdit ? 'admin' : user.is_employee ? 'funcionario' : user.is_operation ? 'operacao' : 'user';
  const [aba, setAba] = useState('agenda');
  const [menuAberto, setMenuAberto] = useState(() => window.innerWidth > 760);
  const [gestaoAberta, setGestaoAberta] = useState(true);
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
    if (!canManageAppointments) return;
    setFormAberto({
      tipo: 'corujao',
      data: sel || iso(ano, mes, 1),
      resp: undefined,
    });
  }

  function abrirEdicao(evento) {
    if (!canManageAppointments) return;
    setFormAberto(evento);
  }

  async function salvarForm(dados) {
    if (!canManageAppointments) return;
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
    if (!canManageAppointments) return;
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

  function navegar(novaAba) {
    setAba(novaAba);
    if (window.matchMedia('(max-width: 760px)').matches) setMenuAberto(false);
  }

  async function salvarMeuPerfil(dados) {
    const perfil = await atualizarPerfil(dados);
    sincronizarFuncionario({
      id: user.id,
      username: perfil.username,
      is_active: true,
      is_employee: user.is_employee,
    });
    return perfil;
  }

  function atualizarUsuarioLocal(perfil) {
    sincronizarFuncionario(perfil);
    sincronizarPerfil(perfil);
  }

  const titulos = {
    agenda: 'Agenda',
    equipe: 'Equipe e usuários',
    escala: 'Gerenciar escala',
    maquinas: 'Computadores',
    consoles: 'Consoles PS5',
    saq: 'SAQ · Dúvidas e orientações',
    inventario: 'Inventário de equipamentos',
    categoriasMaquinas: 'Categorias de máquinas',
    conta: 'Minha conta',
  };
  const iconesTitulos = {
    agenda: CalendarDays,
    equipe: UsersRound,
    escala: Clock3,
    maquinas: Monitor,
    consoles: Gamepad2,
    saq: BookOpenText,
    inventario: Package,
    categoriasMaquinas: Tags,
    conta: UserRound,
  };
  const IconeTitulo = iconesTitulos[aba] || CalendarDays;
  const itens = foco
    ? eventos.filter((item) => item.data === foco.data && (foco.id == null || item.id === foco.id))
    : null;

  return (
    <div className="shell">
      <aside className={`sidebar${menuAberto ? ' sidebar-aberta' : ''}`}>
        <div className="sidebar-topo">
          <div className="sidebar-marca">
            <img className="sidebar-logo" src={logoBase} alt="Base Gaming" />
            <div className="sidebar-titulos">
              <strong>Base Gaming</strong>
              <span>{canEdit ? 'Painel administrativo' : user.is_employee ? 'Funcionário' : user.is_operation ? 'Operação' : 'Agenda e escala'}</span>
            </div>
          </div>
          <button
            className="sidebar-menu-toggle"
            type="button"
            aria-label={menuAberto ? 'Fechar navegação' : 'Abrir navegação'}
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            {menuAberto ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          <button
            className={`sidebar-link${aba === 'agenda' ? ' selecionado' : ''}`}
            type="button"
            aria-current={aba === 'agenda' ? 'page' : undefined}
            onClick={() => navegar('agenda')}
          >
            <CalendarDays size={19} aria-hidden="true" />
            <span>Agenda</span>
          </button>
          {canManageComputers ? (
            <>
              <button
                className={`sidebar-link sidebar-accordion-trigger${gestaoAberta ? ' expandido' : ''}`}
                type="button"
                aria-expanded={gestaoAberta}
                aria-controls="sidebar-gestao"
                onClick={() => setGestaoAberta((aberta) => !aberta)}
              >
                <UsersRound size={19} aria-hidden="true" />
                <span>Gestão</span>
                <ChevronDown className="sidebar-chevron" size={17} aria-hidden="true" />
              </button>
              <div
                className={`sidebar-accordion${gestaoAberta ? ' expandido' : ''}`}
                id="sidebar-gestao"
                aria-hidden={!gestaoAberta}
                inert={!gestaoAberta}
              >
                <div className="sidebar-accordion-inner">
                  {canEdit ? (
                    <>
                      <button
                        className={`sidebar-link sidebar-sub-link${aba === 'equipe' ? ' selecionado' : ''}`}
                        type="button"
                        aria-current={aba === 'equipe' ? 'page' : undefined}
                        onClick={() => navegar('equipe')}
                      >
                        <span>Equipe e usuários</span>
                      </button>
                      <button
                        className={`sidebar-link sidebar-sub-link${aba === 'categoriasMaquinas' ? ' selecionado' : ''}`}
                        type="button"
                        aria-current={aba === 'categoriasMaquinas' ? 'page' : undefined}
                        onClick={() => navegar('categoriasMaquinas')}
                      >
                        <Tags size={17} aria-hidden="true" />
                        <span>Categorias de máquinas</span>
                      </button>
                      <button
                        className={`sidebar-link sidebar-sub-link${aba === 'escala' ? ' selecionado' : ''}`}
                        type="button"
                        aria-current={aba === 'escala' ? 'page' : undefined}
                        onClick={() => navegar('escala')}
                      >
                        <Clock3 size={17} aria-hidden="true" />
                        <span>Gerenciar escala</span>
                      </button>
                    </>
                  ) : null}
                  <button
                    className={`sidebar-link sidebar-sub-link${aba === 'maquinas' ? ' selecionado' : ''}`}
                    type="button"
                    aria-current={aba === 'maquinas' ? 'page' : undefined}
                    onClick={() => navegar('maquinas')}
                  >
                    <Monitor size={17} aria-hidden="true" />
                    <span>Computadores</span>
                  </button>
                  <button
                    className={`sidebar-link sidebar-sub-link${aba === 'consoles' ? ' selecionado' : ''}`}
                    type="button"
                    aria-current={aba === 'consoles' ? 'page' : undefined}
                    onClick={() => navegar('consoles')}
                  >
                    <Gamepad2 size={17} aria-hidden="true" />
                    <span>Consoles</span>
                  </button>
                  <button
                    className={`sidebar-link sidebar-sub-link${aba === 'inventario' ? ' selecionado' : ''}`}
                    type="button"
                    aria-current={aba === 'inventario' ? 'page' : undefined}
                    onClick={() => navegar('inventario')}
                  >
                    <Package size={17} aria-hidden="true" />
                    <span>Inventário</span>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </nav>
        <div className="sidebar-secondary">
          <button
            className={`sidebar-link${aba === 'saq' ? ' selecionado' : ''}`}
            type="button"
            aria-current={aba === 'saq' ? 'page' : undefined}
            onClick={() => navegar('saq')}
          >
            <BookOpenText size={19} aria-hidden="true" />
            <span>SAQ · Ajuda</span>
          </button>
          <button
            className={`sidebar-link${aba === 'conta' ? ' selecionado' : ''}`}
            type="button"
            aria-current={aba === 'conta' ? 'page' : undefined}
            onClick={() => navegar('conta')}
          >
            <UserRound size={19} aria-hidden="true" />
            <span>Minha conta</span>
          </button>
        </div>
        <div className="sidebar-rodape">
          <div className="sidebar-usuario">
            <strong>@{user.nome}</strong>
            <span className={`papel ${papelClasse}`}>{papelDescricao}</span>
          </div>
          <button className="sidebar-sair" type="button" onClick={sair}>
            <LogOut size={18} aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="content-topo">
          <div>
            <p className="content-contexto">
              {canEdit ? 'GESTÃO DA OPERAÇÃO' : user.is_employee ? 'FUNCIONÁRIO' : user.is_operation ? 'EQUIPE DE OPERAÇÃO' : 'CONSULTA'}
            </p>
            <h1 className="content-title">
              <IconeTitulo size={23} aria-hidden="true" />
              {titulos[aba] || titulos.agenda}
            </h1>
          </div>
        </header>
        {erro || erroSessao ? <p className="erro-form aviso-global" role="alert">{erro || erroSessao}</p> : null}
        <div className="main-conteudo">
          {loading ? (
            <div className="painel estado-carregando">Carregando os dados do Supabase…</div>
          ) : aba === 'equipe' && canEdit ? (
            <UserManagementPanel
              currentUserId={user.id}
              onUserUpdated={atualizarUsuarioLocal}
            />
          ) : aba === 'escala' && canEdit ? (
            <ScheduleManagementPanel
              turnos={escala}
              funcionarios={funcionarios}
              onSave={salvarHorario}
              onDelete={removerHorario}
            />
          ) : aba === 'categoriasMaquinas' && canEdit ? (
            <ManagementPanel
              tipo="categorias-maquinas"
              itens={categoriasMaquinas}
              onSave={salvarCategoriaMaquina}
              onToggle={salvarCategoriaMaquina}
            />
          ) : aba === 'maquinas' && canManageComputers ? (
            <ComputerManagementPanel
              computadores={maquinas}
              onSave={salvarMaquina}
              onDelete={removerMaquina}
            />
          ) : aba === 'consoles' && canManageComputers ? (
            <ConsoleManagementPanel />
          ) : aba === 'inventario' && canManageComputers ? (
            <InventoryManagementPanel />
          ) : aba === 'saq' ? (
            <SaqPanel isAdmin={canEdit} userId={user.id} />
          ) : aba === 'conta' ? (
            <AccountManagementPanel
              user={user}
              onUpdateProfile={salvarMeuPerfil}
              onUpdateEmail={atualizarEmail}
              onUpdatePassword={atualizarSenha}
            />
          ) : (
            <div className="app-grid">
              <CalendarPanel
                ano={ano}
                mes={mes}
                sel={sel}
                eventos={eventos}
                canEdit={canManageAppointments}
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
                  canEdit={canManageAppointments}
                  onEdit={abrirEdicao}
                  onDelete={excluir}
                />
              </div>
            </div>
          )}
        </div>
        <footer className="app-footer">
          Todos os Direitos reservados à; AGENCIA BASE COMUNICACAO E EVENTOS LTDA · CNPJ 36.922.053/0001-07
        </footer>

        {formAberto ? (
          <AppointmentForm
            key={formAberto.id ?? `novo-${formAberto.data}`}
            inicial={formAberto}
            funcionarios={funcionarios}
            categoriasMaquinas={categoriasMaquinas}
            onCancel={fecharForm}
            onSave={salvarForm}
          />
        ) : null}
      </main>
    </div>
  );
}
