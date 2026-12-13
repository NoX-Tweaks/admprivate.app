import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { supabase, supabaseConfigured } from '../lib/supabase';
import logoBase from '../../logobase.png';

export function EmailConfirmationScreen() {
  const [resultado, setResultado] = useState({ estado: 'validando' });

  useEffect(() => {
    let ativo = true;

    async function validarConfirmacao() {
      const url = new URL(window.location.href);
      const parametros = new URLSearchParams(url.search);
      const parametrosHash = new URLSearchParams(url.hash.slice(1));
      for (const [chave, valor] of parametrosHash) {
        if (!parametros.has(chave)) parametros.set(chave, valor);
      }

      const erroRetorno = parametros.get('error_description')
        || parametros.get('error')
        || parametros.get('error_code');
      if (erroRetorno) {
        if (ativo) setResultado({ estado: 'erro', mensagem: erroRetorno });
        return;
      }

      if (!supabaseConfigured) {
        if (ativo) {
          setResultado({
            estado: 'erro',
            mensagem: 'Não foi possível validar o email. Tente abrir o link novamente.',
          });
        }
        return;
      }

      const { data, error } = await supabase.auth.getUser();
      if (!ativo) return;
      if (error) {
        setResultado({
          estado: 'erro',
          mensagem: 'Este link de confirmação é inválido ou expirou. Solicite um novo email de confirmação.',
        });
        return;
      }

      if (!data.user?.email_confirmed_at && !data.user?.confirmed_at) {
        setResultado({
          estado: 'erro',
          mensagem: 'Não foi possível confirmar este email. Solicite um novo link e tente novamente.',
        });
        return;
      }

      setResultado({ estado: 'sucesso', email: data.user.email });
    }

    validarConfirmacao().catch((error) => {
      console.error('Não foi possível validar a confirmação do email.', error);
      if (ativo) {
        setResultado({
          estado: 'erro',
          mensagem: 'Ocorreu um erro ao validar o email. Tente abrir o link novamente.',
        });
      }
    });

    return () => {
      ativo = false;
    };
  }, []);

  const validando = resultado.estado === 'validando';
  const confirmado = resultado.estado === 'sucesso';
  const Icone = validando ? LoaderCircle : confirmado ? CircleCheck : CircleAlert;

  return (
    <main className="login-pagina">
      <div className="login-abstract" aria-hidden="true">
        <span className="login-forma-losango" />
        <span className="login-forma-ponto" />
      </div>
      <section className="auth-confirmacao" aria-live="polite">
        <div className="login-brand">
          <img className="login-logo" src={logoBase} alt="Logomarca da Base" />
          <div>
            <h1>Base Gaming</h1>
            <p>Confirmação de email</p>
          </div>
        </div>

        <div className={`auth-confirmacao-status ${confirmado ? 'confirmado' : ''} ${resultado.estado === 'erro' ? 'falhou' : ''}`}>
          <Icone className={validando ? 'auth-confirmacao-carregando' : ''} size={34} aria-hidden="true" />
          <h2>{validando ? 'Validando seu email…' : confirmado ? 'Email confirmado!' : 'Não foi possível confirmar'}</h2>
          {validando ? (
            <p>Estamos verificando sua confirmação com segurança.</p>
          ) : confirmado ? (
            <p>
              {resultado.email ? `O endereço ${resultado.email} foi confirmado.` : 'Seu endereço de email foi confirmado.'}
              {' '}Agora você já pode acessar sua conta.
            </p>
          ) : (
            <p>{resultado.mensagem}</p>
          )}
        </div>

        {!validando ? (
          <button
            className="btn vermelho largo auth-submit"
            type="button"
            onClick={() => window.location.replace(window.location.origin)}
          >
            {confirmado ? 'Continuar para entrar' : 'Voltar para entrar'}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        ) : null}
      </section>
    </main>
  );
}
