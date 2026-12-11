const CONTAS = [
  { login: 'admin', senha: 'admin123', nome: 'Administrador', role: 'admin' },
  { login: 'usuario', senha: 'usuario123', nome: 'Equipe', role: 'user' },
];

export const CONTAS_DEMO = [
  { login: 'admin', senha: 'admin123', papel: 'Gestão (CRUD)' },
  { login: 'usuario', senha: 'usuario123', papel: 'Somente visualização' },
];

export function autenticar(login, senha) {
  const conta = CONTAS.find(
    (item) => item.login === String(login).trim().toLowerCase() && item.senha === senha,
  );
  if (!conta) return null;
  return { login: conta.login, nome: conta.nome, role: conta.role };
}

export function sessaoValida(sessao) {
  return Boolean(
    sessao
    && typeof sessao.login === 'string'
    && typeof sessao.nome === 'string'
    && (sessao.role === 'admin' || sessao.role === 'user'),
  );
}
