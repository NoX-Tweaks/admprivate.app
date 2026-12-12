export const APPOINTMENT_ATTACHMENTS_BUCKET = 'appointment-attachments';

export function nomeArquivoAnexo(path) {
  const nome = path.split('/').pop() || 'anexo';
  return nome.replace(/^[0-9a-f-]{36}-/i, '');
}

export function arquivoImagem(path) {
  return /\.(jpe?g|png)$/i.test(path);
}

export function arquivoAnexoPermitido(file) {
  const extensao = file.name.toLowerCase().split('.').pop();
  const tipoEsperado = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    pdf: 'application/pdf',
  }[extensao];
  return Boolean(tipoEsperado && (!file.type || file.type === tipoEsperado));
}
