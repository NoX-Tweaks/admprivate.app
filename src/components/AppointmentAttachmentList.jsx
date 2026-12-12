import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  APPOINTMENT_ATTACHMENTS_BUCKET,
  arquivoImagem,
  nomeArquivoAnexo,
} from '../lib/attachments';

export function AppointmentAttachmentList({ attachments, onRemove }) {
  const [arquivos, setArquivos] = useState([]);
  const [erro, setErro] = useState('');
  const caminhos = attachments.join('|');

  useEffect(() => {
    let ativo = true;
    async function carregarLinks() {
      if (!attachments.length) {
        setArquivos([]);
        setErro('');
        return;
      }
      const resultados = await Promise.all(attachments.map(async (path) => {
        const { data, error } = await supabase.storage
          .from(APPOINTMENT_ATTACHMENTS_BUCKET)
          .createSignedUrl(path, 60 * 60);
        return { path, url: data?.signedUrl, error };
      }));
      if (!ativo) return;
      setArquivos(resultados);
      const falha = resultados.find((item) => item.error);
      setErro(falha ? `Não foi possível abrir um anexo: ${falha.error.message}` : '');
    }

    carregarLinks().catch((error) => {
      if (ativo) {
        setErro(`Não foi possível carregar os anexos: ${error.message}`);
      }
    });
    return () => {
      ativo = false;
    };
  }, [caminhos]);

  if (!attachments.length) return null;

  return (
    <div className="anexos-reserva">
      {arquivos.map(({ path, url }) => (
        <div className="anexo-reserva" key={path}>
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {arquivoImagem(path) ? <img src={url} alt="" /> : null}
              <span>{nomeArquivoAnexo(path)}</span>
            </a>
          ) : (
            <span>{nomeArquivoAnexo(path)}</span>
          )}
          {onRemove ? (
            <button className="btn perigo" type="button" onClick={() => onRemove(path)}>
              Remover
            </button>
          ) : null}
        </div>
      ))}
      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
    </div>
  );
}
