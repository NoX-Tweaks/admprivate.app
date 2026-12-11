import { useCallback, useEffect, useState } from 'react';
import { gravar, ler } from '../lib/storage';
import { MAQUINAS } from '../lib/constants';

function eventosIniciais() {
  const data = ler('lh_eventos', []);
  if (!Array.isArray(data)) return [];
  return data.filter((item) => item && typeof item.data === 'string' && item.id != null);
}

function escalaInicial() {
  const data = ler('lh_escala', {});
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  return data;
}

function normalizar(dados) {
  const escolhidas = Array.isArray(dados.maquinas) ? dados.maquinas : [];
  return {
    id: dados.id ?? Date.now(),
    tipo: dados.tipo === 'comum' ? 'comum' : 'corujao',
    cliente: String(dados.cliente || '').trim(),
    tel: String(dados.tel || '').trim(),
    data: dados.data,
    maquinas: MAQUINAS.filter((nome) => escolhidas.includes(nome)),
    total: Math.max(0, Number(dados.total) || 0),
    pago: Math.max(0, Number(dados.pago) || 0),
    obs: String(dados.obs || '').trim(),
    resp: dados.resp,
  };
}

export function useAgenda() {
  const [eventos, setEventos] = useState(eventosIniciais);
  const [escala, setEscala] = useState(escalaInicial);

  useEffect(() => { gravar('lh_eventos', eventos); }, [eventos]);
  useEffect(() => { gravar('lh_escala', escala); }, [escala]);

  const salvar = useCallback((dados) => {
    const registro = normalizar(dados);
    setEventos((prev) => {
      const existe = prev.some((item) => item.id === registro.id);
      return existe
        ? prev.map((item) => (item.id === registro.id ? registro : item))
        : [...prev, registro];
    });
    return registro;
  }, []);

  const remover = useCallback((id) => {
    setEventos((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const definirTurno = useCallback((chave, nome) => {
    setEscala((prev) => ({ ...prev, [chave]: nome }));
  }, []);

  return { eventos, escala, salvar, remover, definirTurno };
}
