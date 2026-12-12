import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { APPOINTMENT_ATTACHMENTS_BUCKET } from '../lib/attachments';

function mapearEvento(row) {
  return {
    id: row.id,
    tipo: row.type,
    cliente: row.client,
    tel: row.phone,
    data: row.booking_date,
    maquinas: row.machines || [],
    total: Number(row.total),
    pago: Number(row.paid),
    obs: row.notes || '',
    resp: row.responsible,
    attachments: row.attachments || [],
  };
}

function mapearEventoParaBanco(dados, id, attachments) {
  return {
    id,
    type: dados.tipo === 'comum' ? 'comum' : 'corujao',
    client: String(dados.cliente || '').trim(),
    phone: String(dados.tel || '').trim(),
    booking_date: dados.data,
    machines: Array.isArray(dados.maquinas) ? dados.maquinas : [],
    total: Math.max(0, Number(dados.total) || 0),
    paid: Math.max(0, Number(dados.pago) || 0),
    notes: String(dados.obs || '').trim(),
    responsible: dados.resp,
    attachments,
  };
}

function nomeArquivoSeguro(nome) {
  return nome.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function removerAnexos(paths) {
  if (!paths.length) return '';
  try {
    const { error } = await supabase.storage
      .from(APPOINTMENT_ATTACHMENTS_BUCKET)
      .remove(paths);
    return error?.message || '';
  } catch (error) {
    return error.message;
  }
}

async function enviarAnexos(arquivos, userId, appointmentId) {
  const enviados = [];
  try {
    for (const arquivo of arquivos) {
      const extensao = arquivo.name.toLowerCase().split('.').pop();
      const contentType = arquivo.type || {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        pdf: 'application/pdf',
      }[extensao];
      const path = `${userId}/${appointmentId}/${crypto.randomUUID()}-${nomeArquivoSeguro(arquivo.name)}`;
      const { error } = await supabase.storage
        .from(APPOINTMENT_ATTACHMENTS_BUCKET)
        .upload(path, arquivo, { contentType, upsert: false });
      if (error) throw new Error(`Não foi possível enviar ${arquivo.name}: ${error.message}`);
      enviados.push(path);
    }
    return enviados;
  } catch (error) {
    if (enviados.length) {
      const cleanupError = await removerAnexos(enviados);
      if (cleanupError) throw new Error(`${error.message}; não foi possível limpar os anexos enviados: ${cleanupError}`);
    }
    throw error;
  }
}

export function useAgenda() {
  const [eventos, setEventos] = useState([]);
  const [escala, setEscala] = useState([]);
  const [funcionarios, setFuncionarios] = useState([]);
  const [maquinas, setMaquinas] = useState([]);
  const [categoriasMaquinas, setCategoriasMaquinas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    const [eventosResult, escalaResult, funcionariosResult, maquinasResult, categoriasResult] = await Promise.all([
      supabase.from('appointments').select('*').order('booking_date'),
      supabase.from('weekly_schedule')
        .select('week_start, day, shift, shift_name, start_time, end_time, employee_name')
        .order('week_start')
        .order('day')
        .order('shift'),
      supabase.rpc('list_employee_profiles'),
      supabase.from('machines')
        .select('id, name, machine_number, classification, processor, gpu, ram, storage, motherboard, operating_system, games, active')
        .order('machine_number'),
      supabase.from('booking_machine_options').select('id, name, active').order('name'),
    ]);
    const erroConsulta = [eventosResult, escalaResult, funcionariosResult, maquinasResult, categoriasResult]
      .find((result) => result.error)?.error;
    if (erroConsulta) throw erroConsulta;

    setEventos(eventosResult.data.map(mapearEvento));
    setEscala(escalaResult.data);
    setFuncionarios(funcionariosResult.data);
    setMaquinas(maquinasResult.data);
    setCategoriasMaquinas(categoriasResult.data);
    setErro('');
  }, []);

  useEffect(() => {
    carregar()
      .catch((error) => {
        console.error('Não foi possível carregar os dados do Supabase.', error);
        setErro(`Não foi possível carregar os dados: ${error.message}`);
      })
      .finally(() => setLoading(false));
  }, [carregar]);

  const salvar = useCallback(async (dados) => {
    setErro('');
    const id = dados.id || crypto.randomUUID();
    const anteriores = eventos.find((evento) => evento.id === id)?.attachments || [];
    const pathsCarregados = [];
    const arquivosNovos = Array.isArray(dados.arquivosNovos) ? dados.arquivosNovos : [];
    if (arquivosNovos.length) {
      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          throw new Error(userError?.message || 'Sessão não encontrada.');
        }
        pathsCarregados.push(...await enviarAnexos(arquivosNovos, userData.user.id, id));
      } catch (error) {
        setErro(`Não foi possível salvar os anexos: ${error.message}`);
        throw error;
      }
    }
    const attachments = [
      ...(Array.isArray(dados.attachments) ? dados.attachments : []),
      ...pathsCarregados,
    ];
    const row = mapearEventoParaBanco(dados, id, attachments);
    let resultado;
    try {
      resultado = await supabase.from('appointments').upsert(row).select().single();
    } catch (error) {
      let mensagem = error.message;
      if (pathsCarregados.length) {
        const cleanupError = await removerAnexos(pathsCarregados);
        if (cleanupError) mensagem += ` Não foi possível limpar os anexos enviados: ${cleanupError}`;
      }
      setErro(`Não foi possível salvar o agendamento: ${mensagem}`);
      throw error;
    }
    const { data, error } = resultado;
    if (error) {
      let mensagem = error.message;
      if (pathsCarregados.length) {
        const cleanupError = await removerAnexos(pathsCarregados);
        if (cleanupError) mensagem += ` Não foi possível limpar os anexos enviados: ${cleanupError}`;
      }
      setErro(`Não foi possível salvar o agendamento: ${mensagem}`);
      throw error;
    }
    const registro = mapearEvento(data);
    setEventos((atual) => (
      atual.some((item) => item.id === registro.id)
        ? atual.map((item) => (item.id === registro.id ? registro : item))
        : [...atual, registro]
    ));
    const removidos = anteriores.filter((path) => !attachments.includes(path));
    if (removidos.length) {
      const cleanupError = await removerAnexos(removidos);
      if (cleanupError) setErro(`Reserva salva, mas não foi possível excluir anexos removidos: ${cleanupError}`);
    }
    return registro;
  }, [eventos]);

  const remover = useCallback(async (id) => {
    setErro('');
    const { error } = await supabase.from('appointments').delete().eq('id', id);
    if (error) {
      setErro(`Não foi possível remover o agendamento: ${error.message}`);
      throw error;
    }
    const anexos = eventos.find((evento) => evento.id === id)?.attachments || [];
    setEventos((atual) => atual.filter((item) => item.id !== id));
    if (anexos.length) {
      const cleanupError = await removerAnexos(anexos);
      if (cleanupError) setErro(`Reserva excluída, mas não foi possível remover os anexos: ${cleanupError}`);
    }
  }, [eventos]);

  const definirTurno = useCallback(async (weekStart, day, shift, employeeName) => {
    setErro('');
    const { error } = await supabase
      .from('weekly_schedule')
      .update({ employee_name: employeeName || null })
      .eq('week_start', weekStart)
      .eq('day', day)
      .eq('shift', shift);
    if (error) {
      setErro(`Não foi possível salvar a escala: ${error.message}`);
      throw error;
    }
    setEscala((atual) => atual.map((turno) => (
      turno.week_start === weekStart && turno.day === day && turno.shift === shift
        ? { ...turno, employee_name: employeeName || null }
        : turno
    )));
  }, []);

  const sincronizarFuncionario = useCallback((perfil) => {
    setFuncionarios((atuais) => {
      const semPerfil = atuais.filter((item) => item.id !== perfil.id);
      if (!perfil.is_active || !perfil.is_employee) return semPerfil;
      return [...semPerfil, { id: perfil.id, name: perfil.username, active: true }]
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
  }, []);

  const salvarHorario = useCallback(async (horario) => {
    setErro('');
    const registro = {
      week_start: horario.week_start,
      day: horario.day,
      shift: horario.shift,
      shift_name: horario.shift_name,
      start_time: horario.start_time,
      end_time: horario.end_time,
      employee_name: horario.employee_name || null,
    };
    const { data, error } = await supabase
      .from('weekly_schedule')
      .upsert(registro, { onConflict: 'week_start,day,shift' })
      .select('week_start, day, shift, shift_name, start_time, end_time, employee_name')
      .single();
    if (error) {
      setErro(`Não foi possível salvar o turno: ${error.message}`);
      throw error;
    }
    setEscala((atual) => [
      ...atual.filter((turno) => (
        turno.week_start !== data.week_start || turno.day !== data.day || turno.shift !== data.shift
      )),
      data,
    ].sort((a, b) => a.week_start.localeCompare(b.week_start) || a.day - b.day || a.shift - b.shift));
    return data;
  }, []);

  const removerHorario = useCallback(async (weekStart, day, shift) => {
    setErro('');
    const { error } = await supabase
      .from('weekly_schedule')
      .delete()
      .eq('week_start', weekStart)
      .eq('day', day)
      .eq('shift', shift);
    if (error) {
      setErro(`Não foi possível remover o turno: ${error.message}`);
      throw error;
    }
    setEscala((atual) => atual.filter((turno) => (
      turno.week_start !== weekStart || turno.day !== day || turno.shift !== shift
    )));
  }, []);

  const salvarMaquina = useCallback(async (maquina) => {
    setErro('');
    const machineNumber = Number(maquina.machine_number);
    const { data, error } = await supabase
      .from('machines')
      .upsert({
        ...(maquina.id ? { id: maquina.id } : {}),
        name: `PC ${machineNumber}`,
        machine_number: machineNumber,
        classification: maquina.classification || 'Gamer',
        processor: maquina.processor || '',
        gpu: maquina.gpu || '',
        ram: maquina.ram || '',
        storage: maquina.storage || '',
        motherboard: maquina.motherboard || '',
        operating_system: maquina.operating_system || '',
        games: Array.isArray(maquina.games) ? maquina.games : [],
        active: maquina.active ?? true,
      })
      .select('id, name, machine_number, classification, processor, gpu, ram, storage, motherboard, operating_system, games, active')
      .single();
    if (error) {
      const mensagem = error.code === '23505'
        ? `O número ${machineNumber} já está em uso.`
        : error.message;
      setErro(`Não foi possível salvar o computador: ${mensagem}`);
      throw new Error(mensagem);
    }
    setMaquinas((atual) => (
      atual.some((item) => item.id === data.id)
        ? atual.map((item) => (item.id === data.id ? data : item))
        : [...atual, data]
    ).sort((a, b) => a.machine_number - b.machine_number));
    return data;
  }, []);

  const removerMaquina = useCallback(async (id) => {
    setErro('');
    const { error } = await supabase.from('machines').delete().eq('id', id);
    if (error) {
      setErro(`Não foi possível excluir o computador: ${error.message}`);
      throw error;
    }
    setMaquinas((atual) => atual.filter((item) => item.id !== id));
  }, []);

  const salvarCategoriaMaquina = useCallback(async (categoria) => {
    setErro('');
    const { data, error } = await supabase
      .from('booking_machine_options')
      .upsert({
        ...(categoria.id ? { id: categoria.id } : {}),
        name: String(categoria.name).trim(),
        active: categoria.active ?? true,
      })
      .select('id, name, active')
      .single();
    if (error) {
      const mensagem = error.code === '23505'
        ? `A categoria "${categoria.name}" já existe.`
        : error.message;
      setErro(`Não foi possível salvar a categoria: ${mensagem}`);
      throw new Error(mensagem);
    }
    setCategoriasMaquinas((atuais) => (
      atuais.some((item) => item.id === data.id)
        ? atuais.map((item) => (item.id === data.id ? data : item))
        : [...atuais, data]
    ).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
    return data;
  }, []);

  return {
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
  };
}
