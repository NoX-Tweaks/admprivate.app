-- Execute no SQL Editor do projeto Supabase depois de aplicar schema.sql.
-- O script pode ser executado novamente sem duplicar os módulos ou artigos.
do $$
declare
  brenno_id uuid;
  brenno_ids uuid[];
  windows_module_id uuid;
  games_module_id uuid;
  artigo record;
begin
  select p.id
  into brenno_id
  from public.profiles p
  where lower(btrim(p.username)) = 'brenno'
  limit 1;

  if brenno_id is null then
    select array_agg(p.id)
    into brenno_ids
    from public.profiles p
    where lower(btrim(coalesce(p.nome, ''))) = 'brenno';

    if coalesce(array_length(brenno_ids, 1), 0) <> 1 then
      raise exception 'Não encontrei um único perfil com nome Brenno. Confira o username na tabela profiles antes de executar novamente.';
    end if;

    brenno_id := brenno_ids[1];
  end if;

  if brenno_id is null then
    raise exception 'Não encontrei um perfil com username ou nome Brenno. Confira o cadastro antes de executar novamente.';
  end if;

  insert into public.saq_modules (title, description, created_by)
  select
    'Tutoria do Brenno — Windows',
    'Orientações rápidas de Windows organizadas sob a tutoria do usuário Brenno.',
    brenno_id
  where not exists (
    select 1 from public.saq_modules
    where title = 'Tutoria do Brenno — Windows'
  );

  select id into windows_module_id
  from public.saq_modules
  where title = 'Tutoria do Brenno — Windows'
  order by created_at, id
  limit 1;

  update public.saq_modules
  set created_by = brenno_id,
      description = 'Orientações rápidas de Windows organizadas sob a tutoria do usuário Brenno.'
  where title = 'Tutoria do Brenno — Windows';

  insert into public.saq_modules (title, description, created_by)
  select
    'Tutoria do Brenno — Jogos competitivos',
    'Soluções iniciais para problemas comuns em jogos competitivos, sob a tutoria do usuário Brenno.',
    brenno_id
  where not exists (
    select 1 from public.saq_modules
    where title = 'Tutoria do Brenno — Jogos competitivos'
  );

  select id into games_module_id
  from public.saq_modules
  where title = 'Tutoria do Brenno — Jogos competitivos'
  order by created_at, id
  limit 1;

  update public.saq_modules
  set created_by = brenno_id,
      description = 'Soluções iniciais para problemas comuns em jogos competitivos, sob a tutoria do usuário Brenno.'
  where title = 'Tutoria do Brenno — Jogos competitivos';

  for artigo in
    select *
    from (values
      (
        windows_module_id,
        'Computador lento ou travando',
        '1. Salve seu trabalho e reinicie o computador. 2. Abra o Gerenciador de Tarefas com Ctrl+Shift+Esc e confira se CPU, memória ou disco estão continuamente muito ocupados; feche apenas aplicativos que reconhece e não precisa usar. 3. Em Configurações > Sistema > Armazenamento, revise as sugestões de limpeza antes de remover arquivos. Se continuar, anote o horário e a mensagem exibida e acione o suporte. Não encerre processos do Windows nem apague pastas desconhecidas.',
        'Computador'
      ),
      (
        windows_module_id,
        'Windows está sem áudio',
        '1. Confira se o volume do Windows e do aplicativo não está silenciado. 2. Em Configurações > Sistema > Som, selecione a saída correta (caixas ou headset) e teste o volume. 3. Desconecte e reconecte o headset e confira se ele funciona em outra porta. 4. Se ainda não houver áudio, execute a solução de problemas de som do Windows e informe ao suporte o que já testou.',
        'Computador'
      ),
      (
        windows_module_id,
        'Wi-Fi conectado, mas sem internet',
        '1. Confira se outros dispositivos também estão sem internet. 2. Desative e reative o Wi-Fi e reconecte-se à rede autorizada. 3. Execute a solução de problemas de rede em Configurações > Rede e Internet. 4. Reinicie o roteador somente se tiver autorização e não houver outras pessoas usando a conexão. Se o problema afetar vários dispositivos, registre o horário e avise o responsável pela rede; não altere configurações avançadas do roteador.',
        'Rede/Internet'
      ),
      (
        windows_module_id,
        'Atualização do Windows parece parada',
        'Mantenha o computador ligado à energia e aguarde: algumas atualizações demoram e a tela pode permanecer sem mudanças por um período. Confira se há atividade e espaço livre em Configurações > Sistema > Armazenamento. Não desligue o computador enquanto a tela indicar que uma atualização está sendo instalada. Se continuar sem progresso por muito tempo, fotografe ou anote a mensagem e peça ajuda ao suporte antes de interromper o processo.',
        'Computador'
      ),
      (
        games_module_id,
        'VALORANT não abre ou mostra erro do Vanguard',
        '1. Reinicie o Windows; alguns componentes do Vanguard só iniciam corretamente após reiniciar. 2. Abra o Riot Client e instale as atualizações pendentes do jogo. 3. Se o erro continuar, use as instruções oficiais de reparo do suporte da Riot para reinstalar o Vanguard e reinicie novamente. Não desative o antivírus nem baixe arquivos de correção de sites desconhecidos. Se aparecer um código de erro, anote-o para o suporte.',
        'Jogo/Software'
      ),
      (
        games_module_id,
        'CS2 fecha ao iniciar ou apresenta arquivos com erro',
        '1. Reinicie o Steam e o computador e confira se há atualizações pendentes. 2. Na Biblioteca do Steam, abra as propriedades do Counter-Strike 2 e use a opção para verificar a integridade dos arquivos instalados. 3. Confira se há espaço livre suficiente no disco. Se o problema persistir, anote a mensagem de erro e acione o suporte. Baixe atualizações de driver somente pelos canais oficiais do fabricante.',
        'Jogo/Software'
      ),
      (
        games_module_id,
        'Fortnite não atualiza ou não inicia',
        '1. Reinicie o Epic Games Launcher e confira a conexão e o espaço livre em disco. 2. Na Biblioteca do Launcher, abra as opções do Fortnite e selecione Verificar para reparar os arquivos instalados. 3. Instale atualizações pendentes do Launcher e do Windows e tente novamente. Se houver manutenção ou falha nos serviços da Epic, aguarde a normalização. Não apague manualmente pastas do jogo.',
        'Jogo/Software'
      ),
      (
        games_module_id,
        'Ping alto ou desconexões durante uma partida',
        '1. Feche downloads, streaming e outros aplicativos que estejam usando a rede. 2. Se possível, teste uma conexão cabeada e compare com outros dispositivos. 3. Reinicie o roteador somente com autorização. 4. Verifique se o problema ocorre em mais de um jogo; se ocorrer em todos, informe o responsável pela rede com o horário e a frequência das quedas. Não altere regras de firewall, DNS ou configurações do roteador sem orientação.',
        'Rede/Internet'
      ),
      (
        games_module_id,
        'Microfone não funciona no chat de voz do jogo',
        '1. No Windows, abra Configurações > Sistema > Som e selecione o microfone correto como entrada; faça um teste de áudio. 2. Em Configurações > Privacidade e segurança > Microfone, permita o acesso ao aplicativo do jogo. 3. Dentro do jogo, confira o dispositivo de entrada, o volume e a tecla de ativação por voz. 4. Feche outros aplicativos que possam estar usando o microfone e teste novamente.',
        'Jogo/Software'
      )
    ) as conteudo(module_id, title, description, error_type)
  loop
    update public.saq_articles
    set description = artigo.description,
        error_type = artigo.error_type,
        created_by = brenno_id
    where module_id = artigo.module_id
      and title = artigo.title;

    if not found then
      insert into public.saq_articles (
        module_id,
        title,
        description,
        error_type,
        images,
        links,
        created_by
      )
      values (
        artigo.module_id,
        artigo.title,
        artigo.description,
        artigo.error_type,
        '{}',
        '{}',
        brenno_id
      );
    end if;
  end loop;
end
$$;
