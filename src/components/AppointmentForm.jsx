import { useEffect, useId, useState } from 'react';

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
  };
}

export function AppointmentForm({ inicial, funcionarios, maquinas, onCancel, onSave }) {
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

  const opcoesResp = [...new Set([
    ...funcionarios.filter((item) => item.active).map((item) => item.name),
    ...(form.resp ? [form.resp] : []),
  ])];
  const opcoesMaquinas = [...new Set([
    ...maquinas.filter((item) => item.active).map((item) => item.name),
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
        <h2 id={tituloId}>{editando ? 'Editar agendamento' : 'Novo agendamento'}</h2>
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
          <legend>Máquinas</legend>
          {opcoesMaquinas.map((nome) => (
            <label className="ck" key={nome}>
              <input
                type="checkbox"
                checked={form.maquinas.includes(nome)}
                onChange={() => alternarMaquina(nome)}
              />
              {nome}
            </label>
          ))}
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
