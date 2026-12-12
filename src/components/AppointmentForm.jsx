import { useEffect, useId, useState } from 'react';
import { CalendarPlus, FilePlus2, Gamepad2, Pencil } from 'lucide-react';
import { AppointmentAttachmentList } from './AppointmentAttachmentList';
import { arquivoAnexoPermitido } from '../lib/attachments';

function estadoInicial(inicial, funcionarios) {
  return {
    id: inicial.id ?? null,
    tipo: inicial.tipo === 'comum' ? 'comum' : 'corujao',
    cliente: inicial.cliente || '',
    tel: inicial.tel || '',
    data: inicial.data || '',
    maquinas: Array.isArray(inicial.maquinas) ? [...inicial.maquinas] : [],
    total: inicial.total ?? 0,
    pago: inicial.pago ?? 0,
    obs: inicial.obs || '',
    resp: inicial.resp || funcionarios.find((item) => item.active)?.name || '',
    attachments: Array.isArray(inicial.attachments) ? [...inicial.attachments] : [],
    arquivosNovos: [],
  };
}

export function AppointmentForm({ inicial, funcionarios, categoriasMaquinas, onCancel, onSave }) {
  const [form, setForm] = useState(() => estadoInicial(inicial, funcionarios));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const tituloId = useId();
  const editando = inicial.id != null;

  useEffect(() => {
    const aoTeclar = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', aoTeclar);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = anterior;
    };
  }, [onCancel]);

  function atualizar(campo, valor) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  function alternarMaquina(nome) {
    setForm((atual) => ({
      ...atual,
      maquinas: atual.maquinas.includes(nome)
        ? atual.maquinas.filter((item) => item !== nome)
        : [...atual.maquinas, nome],
    }));
  }

  async function enviar(event) {
    event.preventDefault();
    setErro('');
    if (!form.cliente.trim() || !form.tel.trim() || !form.data) {
      setErro('Preencha cliente, telefone e data.');
      return;
    }
    setSalvando(true);
    try {
      await onSave(form);
    } finally {
      setSalvando(false);
    }
  }

  function selecionarArquivos(event) {
    const selecionados = Array.from(event.target.files || []);
    event.target.value = '';
    const invalidos = selecionados.filter((file) => !arquivoAnexoPermitido(file));
    if (invalidos.length) {
      setErro(`Formato não permitido: ${invalidos.map((file) => file.name).join(', ')}. Use somente JPG, JPEG, PNG ou PDF.`);
      return;
    }
    setErro('');
    setForm((atual) => ({ ...atual, arquivosNovos: [...atual.arquivosNovos, ...selecionados] }));
  }

  const opcoesResp = [...new Set([
    ...funcionarios.filter((item) => item.active).map((item) => item.name),
    ...(form.resp ? [form.resp] : []),
  ])];
  const opcoesMaquinas = [...new Set([
    ...categoriasMaquinas.filter((item) => item.active).map((item) => item.name),
    ...form.maquinas,
  ])];

  return (
    <div className="overlay" onClick={onCancel}>
      <form
        className="modal"
        onClick={(event) => event.stopPropagation()}
        onSubmit={enviar}
        aria-labelledby={tituloId}
      >
        <h2 id={tituloId} className="form-titulo">
          {editando ? <Pencil size={20} aria-hidden="true" /> : <CalendarPlus size={20} aria-hidden="true" />}
          {editando ? 'Editar agendamento' : 'Novo agendamento'}
        </h2>
        <label className="campo">
          Tipo
          <select value={form.tipo} onChange={(event) => atualizar('tipo', event.target.value)}>
            <option value="corujao">Corujão (22h às 5h)</option>
            <option value="comum">Reserva comum</option>
          </select>
        </label>
        <label className="campo">
          Cliente
          <input
            required
            autoComplete="off"
            value={form.cliente}
            onChange={(event) => atualizar('cliente', event.target.value)}
          />
        </label>
        <label className="campo">
          Telefone
          <input
            required
            type="tel"
            autoComplete="off"
            value={form.tel}
            onChange={(event) => atualizar('tel', event.target.value)}
          />
        </label>
        <label className="campo">
          Data
          <input
            required
            type="date"
            value={form.data}
            onChange={(event) => atualizar('data', event.target.value)}
          />
        </label>
        <fieldset>
          <legend><Gamepad2 size={16} aria-hidden="true" />Máquinas disponíveis</legend>
          {opcoesMaquinas.length ? opcoesMaquinas.map((nome) => (
            <label className="ck" key={nome}>
              <input
                type="checkbox"
                checked={form.maquinas.includes(nome)}
                onChange={() => alternarMaquina(nome)}
              />
              {nome}
            </label>
          )) : <p className="vazio">Nenhuma categoria ativa. Peça ao administrador para cadastrar uma.</p>}
        </fieldset>
        <div className="duo">
          <label className="campo">
            Total (R$)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.total}
              onChange={(event) => atualizar('total', event.target.value)}
            />
          </label>
          <label className="campo">
            Pago (R$)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.pago}
              onChange={(event) => atualizar('pago', event.target.value)}
            />
          </label>
        </div>
        <label className="campo">
          Resp. reserva
          <select
            required
            value={form.resp}
            onChange={(event) => atualizar('resp', event.target.value)}
          >
            {!opcoesResp.length ? <option value="">Cadastre um funcionário</option> : null}
            {opcoesResp.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
          </select>
        </label>
        <label className="campo">
          Observação
          <textarea rows="2" value={form.obs} onChange={(event) => atualizar('obs', event.target.value)} />
        </label>
        <label className="campo">
          <span className="computador-campo-titulo"><FilePlus2 size={16} aria-hidden="true" />Anexos (JPG, JPEG, PNG ou PDF)</span>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            multiple
            onChange={selecionarArquivos}
          />
        </label>
        <AppointmentAttachmentList
          attachments={form.attachments}
          onRemove={(path) => atualizar('attachments', form.attachments.filter((item) => item !== path))}
        />
        {form.arquivosNovos.length ? (
          <ul className="anexos-pendentes">
            {form.arquivosNovos.map((file, index) => (
              <li key={`${file.name}-${file.lastModified}-${index}`}>
                <span>{file.name}</span>
                <button
                  className="btn perigo"
                  type="button"
                  onClick={() => atualizar(
                    'arquivosNovos',
                    form.arquivosNovos.filter((_, itemIndex) => itemIndex !== index),
                  )}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
        <div className="acoes">
          <button className="btn" type="button" onClick={onCancel} disabled={salvando}>Cancelar</button>
          <button className="btn vermelho" type="submit" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
