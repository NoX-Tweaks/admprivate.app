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
  const [escala, setEscala] = useState({});
  const [funcionarios, setFuncionarios] = useState([]);
  const [maquinas, setMaquinas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    const [eventosResult, escalaResult, funcionariosResult, maquinasResult] = await Promise.all([
      supabase.from('appointments').select('*').order('booking_date'),
      supabase.from('weekly_schedule').select('day, shift, employee_name'),
      supabase.from('employees').select('id, name, active').order('name'),
      supabase.from('machines').select('id, name, active').order('name'),
    ]);
    const erroConsulta = [eventosResult, escalaResult, funcionariosResult, maquinasResult]
      .find((result) => result.error)?.error;
    if (erroConsulta) throw erroConsulta;

    setEventos(eventosResult.data.map(mapearEvento));
    setEscala(Object.fromEntries(
      escalaResult.data.map((item) => [`${item.day}-${item.shift}`, item.employee_name]),
    ));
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

  const definirTurno = useCallback(async (chave, employeeName) => {
    setErro('');
    const [day, shift] = chave.split('-').map(Number);
    const { error } = await supabase.from('weekly_schedule').upsert(
      { day, shift, employee_name: employeeName },
      { onConflict: 'day,shift' },
    );
    if (error) {
      setErro(`Não foi possível salvar a escala: ${error.message}`);
      throw error;
    }
    setEscala((atual) => ({ ...atual, [chave]: employeeName }));
  }, []);

  const salvarFuncionario = useCallback(async (funcionario) => {
    setErro('');
    const { data, error } = await supabase
      .from('employees')
      .upsert(funcionario)
      .select('id, name, active')
      .single();
    if (error) {
      setErro(`Não foi possível salvar o funcionário: ${error.message}`);
      throw error;
    }
    setFuncionarios((atual) => (
      atual.some((item) => item.id === data.id)
        ? atual.map((item) => (item.id === data.id ? data : item))
        : [...atual, data]
    ).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
    if (funcionario.id) {
      const anterior = funcionarios.find((item) => item.id === funcionario.id)?.name;
      if (anterior && anterior !== data.name) {
        setEventos((atual) => atual.map((item) => (
          item.resp === anterior ? { ...item, resp: data.name } : item
        )));
        setEscala((atual) => Object.fromEntries(
          Object.entries(atual).map(([chave, nome]) => [chave, nome === anterior ? data.name : nome]),
        ));
      }
    }
    return data;
  }, [funcionarios]);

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
    salvarFuncionario,
    salvarMaquina,
  };
}
