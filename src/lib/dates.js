export function iso(ano, mes, dia) {
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function br(dataIso) {
  const [ano, mes, dia] = String(dataIso).split('-');
  return `${dia}/${mes}/${ano}`;
}

export function brCurta(dataIso) {
  const [, mes, dia] = String(dataIso).split('-');
  return `${dia}/${mes}`;
}

export function moeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function montarDias(ano, mes) {
  const inicio = new Date(ano, mes, 1).getDay();
  const total = new Date(ano, mes + 1, 0).getDate();
  const celulas = Array.from({ length: inicio }, () => null);
  for (let dia = 1; dia <= total; dia += 1) celulas.push(dia);
  return celulas;
}

export function prefixoMes(ano, mes) {
  return `${ano}-${String(mes + 1).padStart(2, '0')}`;
}

export function hojeIso() {
  const hoje = new Date();
  return iso(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
}
