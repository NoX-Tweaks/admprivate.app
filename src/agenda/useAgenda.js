import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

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
  };
}

function mapearEventoParaBanco(dados) {
  return {
    id: dados.id || crypto.randomUUID(),
    type: dados.tipo === 'comum' ? 'comum' : 'corujao',
    client: String(dados.cliente || '').trim(),
    phone: String(dados.tel || '').trim(),
    booking_date: dados.data,
    machines: Array.isArray(dados.maquinas) ? dados.maquinas : [],
    total: Math.max(0, Number(dados.total) || 0),
    paid: Math.max(0, Number(dados.pago) || 0),
    notes: String(dados.obs || '').trim(),
    responsible: dados.resp,
  };
}

export function useAgenda() {
  const [eventos, setEventos] = useState([]);
  const [escala, setEscala] = useState([]);
  const [funcionarios, setFuncionarios] = useState([]);
  const [maquinas, setMaquinas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    const [eventosResult, escalaResult, funcionariosResult, maquinasResult] = await Promise.all([
      supabase.from('appointments').select('*').order('booking_date'),
      supabase.from('weekly_schedule')
        .select('week_start, day, shift, shift_name, start_time, end_time, employee_name')
        .order('week_start')
        .order('day')
        .order('shift'),
      supabase.rpc('list_employee_profiles'),
      supabase.from('machines').select('id, name, active').order('name'),
    ]);
    const erroConsulta = [eventosResult, escalaResult, funcionariosResult, maquinasResult]
      .find((result) => result.error)?.error;
    if (erroConsulta) throw erroConsulta;

    setEventos(eventosResult.data.map(mapearEvento));
    setEscala(escalaResult.data);
    setFuncionarios(funcionariosResult.data);
    setMaquinas(maquinasResult.data);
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
    const row = mapearEventoParaBanco(dados);
    const { data, error } = await supabase.from('appointments').upsert(row).select().single();
    if (error) {
      setErro(`Não foi possível salvar o agendamento: ${error.message}`);
      throw error;
    }
    const registro = mapearEvento(data);
    setEventos((atual) => (
      atual.some((item) => item.id === registro.id)
        ? atual.map((item) => (item.id === registro.id ? registro : item))
        : [...atual, registro]
    ));
    return registro;
  }, []);

  const remover = useCallback(async (id) => {
    setErro('');
    const { error } = await supabase.from('appointments').delete().eq('id', id);
    if (error) {
      setErro(`Não foi possível remover o agendamento: ${error.message}`);
      throw error;
    }
    setEventos((atual) => atual.filter((item) => item.id !== id));
  }, []);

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
    const { data, error } = await supabase
      .from('machines')
      .upsert(maquina)
      .select('id, name, active')
      .single();
    if (error) {
      setErro(`Não foi possível salvar a máquina: ${error.message}`);
      throw error;
    }
    setMaquinas((atual) => (
      atual.some((item) => item.id === data.id)
        ? atual.map((item) => (item.id === data.id ? data : item))
        : [...atual, data]
    ).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
    if (maquina.id) {
      const anterior = maquinas.find((item) => item.id === maquina.id)?.name;
      if (anterior && anterior !== data.name) {
        setEventos((atual) => atual.map((item) => ({
          ...item,
          maquinas: item.maquinas.map((nome) => (nome === anterior ? data.name : nome)),
        })));
      }
    }
    return data;
  }, [maquinas]);

  return {
    eventos,
    escala,
    funcionarios,
    maquinas,
    loading,
    erro,
    salvar,
    remover,
    definirTurno,
    sincronizarFuncionario,
    salvarHorario,
    removerHorario,
    salvarMaquina,
  };
}
