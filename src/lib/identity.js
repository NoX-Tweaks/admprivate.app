export function cpfValido(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const calcularDigito = (base, pesoInicial) => {
    const soma = base
      .split('')
      .reduce((total, digit, index) => total + Number(digit) * (pesoInicial - index), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return calcularDigito(digits.slice(0, 9), 10) === Number(digits[9])
    && calcularDigito(digits.slice(0, 10), 11) === Number(digits[10]);
}
