export function ler(chave, fallback) {
  try {
    const bruto = localStorage.getItem(chave);
    if (bruto == null) return fallback;
    const dado = JSON.parse(bruto);
    return dado ?? fallback;
  } catch {
    return fallback;
  }
}

export function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* armazenamento cheio ou bloqueado: a tela segue com o estado em memória */
  }
}

export function apagar(chave) {
  try {
    localStorage.removeItem(chave);
  } catch {
    /* ignore */
  }
}
