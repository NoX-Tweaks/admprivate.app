import { useEffect, useId, useState } from 'react';
import {
  BookOpenText,
  ExternalLink,
  FileImage,
  FolderPlus,
  ImagePlus,
  Link2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const BUCKET = 'saq-article-images';
const TAMANHO_MAXIMO_IMAGEM = 8 * 1024 * 1024;
const TIPOS_ERRO = ['Computador', 'Rede/Internet', 'Jogo/Software', 'Conta/Acesso', 'Agendamento', 'Outro'];
const TIPOS_IMAGEM = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

function nomeImagem(path) {
  const nome = path.split('/').pop() || 'imagem';
  return nome.replace(/^[0-9a-f-]{36}-/i, '');
}

function imagemPermitida(file) {
  const extensao = file.name.toLowerCase().split('.').pop();
  return Boolean(
    TIPOS_IMAGEM[extensao]
    && (!file.type || file.type === TIPOS_IMAGEM[extensao])
    && file.size > 0
    && file.size <= TAMANHO_MAXIMO_IMAGEM,
  );
}

function linksValidos(valor) {
  const links = valor.split('\n').map((link) => link.trim()).filter(Boolean);
  for (const link of links) {
    try {
      const url = new URL(link);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    } catch {
      return null;
    }
  }
  return links;
}

function validarLinks(valor) {
  return linksValidos(valor) !== null;
}

async function removerImagens(caminhos) {
  if (!caminhos.length) return '';
  try {
    const { error } = await supabase.storage.from(BUCKET).remove(caminhos);
    return error?.message || '';
  } catch (error) {
    return error.message;
  }
}

function linkHttpValido(link) {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function SaqPanel({ isAdmin, userId }) {
  const [modulos, setModulos] = useState([]);
  const [artigos, setArtigos] = useState([]);
  const [moduloSelecionado, setModuloSelecionado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [erroImagens, setErroImagens] = useState('');
  const [imagemUrls, setImagemUrls] = useState({});
  const [busca, setBusca] = useState('');
  const [editorModulo, setEditorModulo] = useState(null);
  const [editorArtigo, setEditorArtigo] = useState(null);
  const tituloId = useId();
  const modalAberto = editorModulo !== null || editorArtigo !== null;

  const artigosDoModulo = artigos
    .filter((artigo) => artigo.module_id === moduloSelecionado)
    .filter((artigo) => {
      const termo = busca.trim().toLocaleLowerCase('pt-BR');
      return !termo
        || `${artigo.title} ${artigo.description} ${artigo.error_type}`
          .toLocaleLowerCase('pt-BR')
          .includes(termo);
    });
  const caminhosImagem = artigos.flatMap((artigo) => artigo.images || []).join('|');

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const [modulosResult, artigosResult] = await Promise.all([
        supabase.from('saq_modules').select('id, title, description, created_by, created_at').order('title'),
        supabase.from('saq_articles')
          .select('id, module_id, title, description, error_type, images, links, created_by, created_at')
          .order('created_at', { ascending: false }),
      ]);
      const erroConsulta = modulosResult.error || artigosResult.error;
      if (erroConsulta) throw erroConsulta;
      if (!ativo) return;
      setModulos(modulosResult.data);
      setArtigos(artigosResult.data);
      setModuloSelecionado((atual) => (
        modulosResult.data.some((modulo) => modulo.id === atual)
          ? atual
          : modulosResult.data[0]?.id || null
      ));
    }

    carregar()
      .catch((erroCarregamento) => {
        console.error('Não foi possível carregar o conteúdo SAQ.', erroCarregamento);
        if (ativo) setErro(`Não foi possível carregar o SAQ: ${erroCarregamento.message}`);
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    async function carregarImagens() {
      const caminhos = [...new Set(artigos.flatMap((artigo) => artigo.images || []))];
      if (!caminhos.length) {
        setImagemUrls({});
        setErroImagens('');
        return;
      }
      const resultados = await Promise.all(caminhos.map(async (path) => {
        const { data, error: erroUrl } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
        return { path, url: data?.signedUrl, error: erroUrl };
      }));
      if (!ativo) return;
      setImagemUrls(Object.fromEntries(resultados.map(({ path, url }) => [path, url])));
      const falha = resultados.find((resultado) => resultado.error);
      setErroImagens(falha ? `Não foi possível abrir uma imagem do SAQ: ${falha.error.message}` : '');
    }

    carregarImagens().catch((erroCarregamento) => {
      if (ativo) setErroImagens(`Não foi possível carregar as imagens: ${erroCarregamento.message}`);
    });
    return () => {
      ativo = false;
    };
  }, [caminhosImagem]);

  useEffect(() => {
    if (!modalAberto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [modalAberto]);

  useEffect(() => {
    if (!modalAberto) return undefined;
    const aoTeclar = (event) => {
      if (event.key === 'Escape' && !salvando) {
        setEditorModulo(null);
        setEditorArtigo(null);
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [modalAberto, salvando]);

  function iniciarModulo(modulo = null) {
    setErro('');
    setEditorModulo(modulo
      ? { id: modulo.id, title: modulo.title, description: modulo.description }
      : { title: '', description: '' });
  }

  function iniciarArtigo(artigo = null) {
    setErro('');
    setEditorArtigo(artigo
      ? {
        ...artigo,
        images: [...(artigo.images || [])],
        newImages: [],
        linksText: (artigo.links || []).join('\n'),
      }
      : {
        module_id: moduloSelecionado,
        title: '',
        description: '',
        error_type: TIPOS_ERRO[0],
        images: [],
        newImages: [],
        linksText: '',
      });
  }

  async function salvarModulo(event) {
    event.preventDefault();
    setErro('');
    if (!editorModulo.title.trim()) {
      setErro('Informe o título do módulo.');
      return;
    }

    setSalvando(true);
    try {
      const { data, error: erroSalvar } = await supabase
        .from('saq_modules')
        .upsert({
          ...(editorModulo.id ? { id: editorModulo.id } : {}),
          title: editorModulo.title.trim(),
          description: editorModulo.description.trim(),
          created_by: userId,
        })
        .select('id, title, description, created_by, created_at')
        .single();
      if (erroSalvar) throw erroSalvar;
      setModulos((atuais) => [
        ...atuais.filter((item) => item.id !== data.id),
        data,
      ].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')));
      if (!editorModulo.id) setModuloSelecionado(data.id);
      setEditorModulo(null);
    } catch (erroSalvar) {
      setErro(`Não foi possível salvar o módulo: ${erroSalvar.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function salvarArtigo(event) {
    event.preventDefault();
    setErro('');
    if (!editorArtigo.title.trim() || !editorArtigo.description.trim()) {
      setErro('Informe o título e a orientação do artigo.');
      return;
    }
    const links = linksValidos(editorArtigo.linksText);
    if (!links) {
      setErro('Confira os links: use endereços completos iniciados por http:// ou https://.');
      return;
    }
    const artigoId = editorArtigo.id || crypto.randomUUID();
    const novosCaminhos = [];

    setSalvando(true);
    let artigoSalvo;
    try {
      for (const imagem of editorArtigo.newImages) {
        const extensao = imagem.name.toLowerCase().split('.').pop();
        const path = `${userId}/${editorArtigo.module_id}/${artigoId}/${crypto.randomUUID()}-${imagem.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error: erroUpload } = await supabase.storage
          .from(BUCKET)
          .upload(path, imagem, { contentType: imagem.type || TIPOS_IMAGEM[extensao], upsert: false });
        if (erroUpload) throw new Error(`Não foi possível enviar "${imagem.name}": ${erroUpload.message}`);
        novosCaminhos.push(path);
      }

      const { data, error: erroSalvar } = await supabase
        .from('saq_articles')
        .upsert({
          ...(editorArtigo.id ? { id: editorArtigo.id } : { id: artigoId }),
          module_id: editorArtigo.module_id,
          title: editorArtigo.title.trim(),
          description: editorArtigo.description.trim(),
          error_type: editorArtigo.error_type,
          images: [...editorArtigo.images, ...novosCaminhos],
          links,
          created_by: editorArtigo.created_by || userId,
        })
        .select('id, module_id, title, description, error_type, images, links, created_by, created_at')
        .single();
      if (erroSalvar) throw erroSalvar;
      artigoSalvo = data;
    } catch (erroSalvar) {
      const erroLimpeza = await removerImagens(novosCaminhos);
      setErro(erroLimpeza
        ? `Não foi possível salvar o artigo: ${erroSalvar.message}. Também houve falha ao limpar os novos arquivos: ${erroLimpeza}`
        : `Não foi possível salvar o artigo: ${erroSalvar.message}`);
      setSalvando(false);
      return;
    }

    const caminhosRemovidos = (editorArtigo.images || []).filter((path) => !artigoSalvo.images.includes(path));
    setArtigos((atuais) => [
      artigoSalvo,
      ...atuais.filter((artigo) => artigo.id !== artigoSalvo.id),
    ]);
    setEditorArtigo(null);
    const erroLimpezaImagens = await removerImagens(caminhosRemovidos);
    if (erroLimpezaImagens) setErro(`Artigo salvo, mas não foi possível remover imagens antigas: ${erroLimpezaImagens}`);
    setSalvando(false);
  }

  async function excluirArtigo(artigo) {
    if (!window.confirm(`Excluir o artigo "${artigo.title}"?`)) return;
    setErro('');
    setSalvando(true);
    try {
      const { error: erroExcluir } = await supabase.from('saq_articles').delete().eq('id', artigo.id);
      if (erroExcluir) throw erroExcluir;
      setArtigos((atuais) => atuais.filter((item) => item.id !== artigo.id));
      const erroRemoverImagens = await removerImagens(artigo.images || []);
      if (erroRemoverImagens) setErro(`Artigo excluído, mas não foi possível remover as imagens: ${erroRemoverImagens}`);
    } catch (erroExcluir) {
      setErro(`Não foi possível excluir o artigo: ${erroExcluir.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function excluirModulo(modulo) {
    if (!window.confirm(`Excluir o módulo "${modulo.title}" e todos os seus artigos?`)) return;
    setErro('');
    setSalvando(true);
    try {
      const artigosModulo = artigos.filter((artigo) => artigo.module_id === modulo.id);
      const imagens = artigosModulo.flatMap((artigo) => artigo.images || []);
      const { error: erroExcluir } = await supabase.from('saq_modules').delete().eq('id', modulo.id);
      if (erroExcluir) throw erroExcluir;
      const modulosRestantes = modulos.filter((item) => item.id !== modulo.id);
      setModulos(modulosRestantes);
      setArtigos((atuais) => atuais.filter((artigo) => artigo.module_id !== modulo.id));
      if (moduloSelecionado === modulo.id) setModuloSelecionado(modulosRestantes[0]?.id || null);
      const erroRemoverImagens = await removerImagens(imagens);
      if (erroRemoverImagens) setErro(`Módulo excluído, mas não foi possível remover as imagens: ${erroRemoverImagens}`);
    } catch (erroExcluir) {
      setErro(`Não foi possível excluir o módulo: ${erroExcluir.message}`);
    } finally {
      setSalvando(false);
    }
  }

  function selecionarImagens(event) {
    const arquivos = Array.from(event.target.files || []);
    event.target.value = '';
    const invalidas = arquivos.filter((arquivo) => !imagemPermitida(arquivo));
    if (invalidas.length) {
      setErro('Use imagens JPG, PNG, WEBP ou GIF de até 8 MB cada.');
      return;
    }
    setErro('');
    setEditorArtigo((atual) => ({ ...atual, newImages: [...atual.newImages, ...arquivos] }));
  }

  function removerImagemExistente(path) {
    setEditorArtigo((atual) => ({ ...atual, images: atual.images.filter((item) => item !== path) }));
  }

  function removerImagemNova(index) {
    setEditorArtigo((atual) => ({
      ...atual,
      newImages: atual.newImages.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  const moduloAtual = modulos.find((modulo) => modulo.id === moduloSelecionado);

  return (
    <section className="painel gestao-painel saq-painel" aria-label="Dúvidas frequentes e orientações">
      <div className="lista-topo computador-cabecalho">
        <div>
          <span className="computador-sobretitulo"><BookOpenText size={14} aria-hidden="true" />CENTRAL DE AJUDA</span>
          <h2>SAQ · Dúvidas frequentes</h2>
          <p>Orientações e soluções para ajudar a equipe no dia a dia.</p>
        </div>
        {isAdmin ? (
          <button className="btn vermelho" type="button" onClick={() => iniciarModulo()} disabled={salvando}>
            <FolderPlus size={16} aria-hidden="true" />Criar módulo
          </button>
        ) : null}
      </div>

      {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
      {erroImagens ? <p className="erro-form" role="alert">{erroImagens}</p> : null}
      {loading ? <p className="vazio">Carregando central de ajuda…</p> : null}

      {!loading && modulos.length ? (
        <div className="saq-layout">
          <nav className="saq-modulos" aria-label="Módulos de ajuda">
            {modulos.map((modulo) => (
              <div className={`saq-modulo${moduloSelecionado === modulo.id ? ' selecionado' : ''}`} key={modulo.id}>
                <button
                  className="saq-modulo-selecionar"
                  type="button"
                  aria-current={moduloSelecionado === modulo.id ? 'page' : undefined}
                  onClick={() => setModuloSelecionado(modulo.id)}
                >
                  <strong>{modulo.title}</strong>
                  {modulo.description ? <small>{modulo.description}</small> : null}
                </button>
                {isAdmin ? (
                  <div className="saq-modulo-acoes">
                    <button className="btn" type="button" aria-label={`Editar módulo ${modulo.title}`} onClick={() => iniciarModulo(modulo)}>
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button className="btn perigo" type="button" aria-label={`Excluir módulo ${modulo.title}`} onClick={() => excluirModulo(modulo)} disabled={salvando}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </nav>

          <div className="saq-conteudo">
            <div className="lista-topo saq-artigos-topo">
              <div>
                <h3>{moduloAtual?.title || 'Artigos'}</h3>
                {moduloAtual?.description ? <p>{moduloAtual.description}</p> : null}
              </div>
              {isAdmin ? (
                <button
                  className="btn vermelho"
                  type="button"
                  onClick={() => iniciarArtigo()}
                  disabled={!moduloSelecionado || salvando}
                >
                  <Plus size={15} aria-hidden="true" />Novo artigo
                </button>
              ) : null}
            </div>
            <label className="campo saq-busca">
              Buscar artigos
              <input value={busca} onChange={(event) => setBusca(event.target.value)} />
            </label>
            {artigosDoModulo.length ? (
              <div className="saq-artigos">
                {artigosDoModulo.map((artigo) => (
                  <article className="saq-artigo" key={artigo.id}>
                    <div className="saq-artigo-topo">
                      <div>
                        <span className="saq-tipo-erro">{artigo.error_type}</span>
                        <h4>{artigo.title}</h4>
                      </div>
                      {isAdmin ? (
                        <div className="saq-artigo-acoes">
                          <button className="btn" type="button" aria-label={`Editar artigo ${artigo.title}`} onClick={() => iniciarArtigo(artigo)}>
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button className="btn perigo" type="button" aria-label={`Excluir artigo ${artigo.title}`} onClick={() => excluirArtigo(artigo)} disabled={salvando}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                    <p className="saq-artigo-descricao">{artigo.description}</p>
                    {artigo.images?.length ? (
                      <div className="saq-imagens">
                        {artigo.images.map((path) => (
                          imagemUrls[path] ? (
                            <a href={imagemUrls[path]} target="_blank" rel="noreferrer" key={path} aria-label={`Abrir imagem ${nomeImagem(path)}`}>
                              <img src={imagemUrls[path]} alt={nomeImagem(path)} loading="lazy" />
                            </a>
                          ) : null
                        ))}
                      </div>
                    ) : null}
                    {artigo.links?.length ? (
                      <ul className="saq-links">
                        {artigo.links.filter(linkHttpValido).map((link) => (
                          <li key={link}>
                            <a href={link} target="_blank" rel="noreferrer">
                              <ExternalLink size={14} aria-hidden="true" />{link}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <p className="vazio">
                {busca ? 'Nenhum artigo corresponde à busca.' : 'Ainda não há artigos neste módulo.'}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {!loading && !modulos.length ? (
        <div className="saq-vazio">
          <BookOpenText size={30} aria-hidden="true" />
          <h3>Nenhum módulo publicado</h3>
          <p>{isAdmin ? 'Crie um módulo para começar a organizar as orientações.' : 'A administração ainda não publicou conteúdos de ajuda.'}</p>
          {isAdmin ? (
            <button className="btn vermelho" type="button" onClick={() => iniciarModulo()}>
              <FolderPlus size={16} aria-hidden="true" />Criar primeiro módulo
            </button>
          ) : null}
        </div>
      ) : null}

      {modalAberto ? (
        <div className="overlay" onClick={(event) => {
          if (event.target === event.currentTarget && !salvando) {
            setEditorModulo(null);
            setEditorArtigo(null);
          }
        }}>
          {editorModulo ? (
            <form
              className="modal saq-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={salvarModulo}
              role="dialog"
              aria-modal="true"
              aria-labelledby={tituloId}
            >
              <div className="computador-modal-topo">
                <h2 id={tituloId} className="form-titulo">
                  <FolderPlus size={19} aria-hidden="true" />
                  {editorModulo.id ? 'Editar módulo' : 'Criar módulo'}
                </h2>
                <button className="btn" type="button" aria-label="Fechar" onClick={() => setEditorModulo(null)} disabled={salvando}>
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
              <label className="campo">
                Título do módulo
                <input autoFocus required maxLength={120} value={editorModulo.title} onChange={(event) => setEditorModulo((atual) => ({ ...atual, title: event.target.value }))} />
              </label>
              <label className="campo">
                Descrição
                <textarea rows="3" maxLength={500} value={editorModulo.description} onChange={(event) => setEditorModulo((atual) => ({ ...atual, description: event.target.value }))} />
              </label>
              {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
              <div className="acoes">
                <button className="btn" type="button" onClick={() => setEditorModulo(null)} disabled={salvando}>Cancelar</button>
                <button className="btn vermelho" type="submit" disabled={salvando}>
                  <Save size={16} aria-hidden="true" />{salvando ? 'Salvando…' : 'Salvar módulo'}
                </button>
              </div>
            </form>
          ) : editorArtigo ? (
            <form
              className="modal saq-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={salvarArtigo}
              role="dialog"
              aria-modal="true"
              aria-labelledby={tituloId}
            >
              <div className="computador-modal-topo">
                <h2 id={tituloId} className="form-titulo">
                  <BookOpenText size={19} aria-hidden="true" />
                  {editorArtigo.id ? 'Editar artigo' : 'Criar artigo'}
                </h2>
                <button className="btn" type="button" aria-label="Fechar" onClick={() => setEditorArtigo(null)} disabled={salvando}>
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
              <label className="campo">
                Título
                <input autoFocus required maxLength={160} value={editorArtigo.title} onChange={(event) => setEditorArtigo((atual) => ({ ...atual, title: event.target.value }))} />
              </label>
              <label className="campo">
                Tipo de erro
                <select value={editorArtigo.error_type} onChange={(event) => setEditorArtigo((atual) => ({ ...atual, error_type: event.target.value }))}>
                  {TIPOS_ERRO.map((tipo) => <option value={tipo} key={tipo}>{tipo}</option>)}
                </select>
              </label>
              <label className="campo">
                Descrição e orientação
                <textarea required rows="6" maxLength={6000} value={editorArtigo.description} onChange={(event) => setEditorArtigo((atual) => ({ ...atual, description: event.target.value }))} />
              </label>
              <label className="campo">
                <span><Link2 size={15} aria-hidden="true" />Links (um por linha)</span>
                <textarea
                  rows="3"
                  placeholder={'https://exemplo.com/guia'}
                  value={editorArtigo.linksText}
                  onChange={(event) => setEditorArtigo((atual) => ({ ...atual, linksText: event.target.value }))}
                  aria-invalid={!validarLinks(editorArtigo.linksText)}
                />
              </label>
              <label className="campo">
                <span><ImagePlus size={15} aria-hidden="true" />Imagens (JPG, PNG, WEBP ou GIF; até 8 MB cada)</span>
                <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif" multiple onChange={selecionarImagens} />
              </label>
              {editorArtigo.images.length || editorArtigo.newImages.length ? (
                <ul className="saq-imagens-pendentes">
                  {editorArtigo.images.map((path) => (
                    <li key={path}>
                      <FileImage size={15} aria-hidden="true" /><span>{nomeImagem(path)}</span>
                      <button className="btn perigo" type="button" onClick={() => removerImagemExistente(path)}>Remover</button>
                    </li>
                  ))}
                  {editorArtigo.newImages.map((file, index) => (
                    <li key={`${file.name}-${file.lastModified}`}>
                      <FileImage size={15} aria-hidden="true" /><span>{file.name} · novo</span>
                      <button className="btn perigo" type="button" onClick={() => removerImagemNova(index)}>Remover</button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {erro ? <p className="erro-form" role="alert">{erro}</p> : null}
              <div className="acoes">
                <button className="btn" type="button" onClick={() => setEditorArtigo(null)} disabled={salvando}>Cancelar</button>
                <button className="btn vermelho" type="submit" disabled={salvando}>
                  <Save size={16} aria-hidden="true" />{salvando ? 'Salvando…' : 'Salvar artigo'}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
