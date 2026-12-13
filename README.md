# Base Gaming

## Conectar ao Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No painel do projeto, abra **SQL Editor** e execute (ou reexecute para atualizar) o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql).
3. Crie a conta inicial pela aba **Criar conta**. Depois de confirmar o e-mail (se essa opção estiver ativa), promova o usuário a administrador pelo SQL Editor:

   ```sql
   update public.profiles
   set role = 'admin'
   where username = 'USUARIO_ESCOLHIDO';
   ```

   As contas criadas pela aba **Criar conta** recebem automaticamente o papel `user`, com acesso somente de visualização. Depois de promover a primeira conta, administradores podem alterar papéis, bloquear/liberar contas e marcar funcionários ou pessoas da **Operação** na aba **Equipe e usuários**. A classificação Operação permite gerir os computadores; a flag **Funcionário** permite gerir computadores e criar, editar ou excluir agendamentos, sem conceder acesso à gestão da escala ou às categorias de máquinas. Usuários marcados como funcionários aparecem nas opções de escala e responsáveis pelo username. A aba **Gerenciar escala** permite selecionar a semana e configurar horários e responsáveis para Abertura, Intermédio e Fechamento, com Corujão opcional em cada dia.
4. Copie a **Project URL** e a chave pública **anon / publishable** em **Project Settings → API**.
5. Na raiz do projeto, crie `.env.local` com:

   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sua_chave_publica_publishable
   ```

   Também é aceito `VITE_SUPABASE_ANON_KEY` para projetos que ainda usam a chave `anon`. O `.env.local` é ignorado pelo Git. Reinicie o servidor (`npm run dev`) após alterar as variáveis.

Use somente a chave pública `anon`/`publishable` no navegador. **Nunca coloque `service_role` ou outra chave secreta em variáveis `VITE_*`**. A proteção dos dados é feita pelas políticas RLS instaladas pelo schema.

### Deploy na Vercel

O `.env.local` é usado apenas no desenvolvimento local e não deve ser enviado ao Git. Para conectar o deploy ao Supabase:

1. No projeto da Vercel, abra **Settings → Environment Variables**.
2. Cadastre `VITE_SUPABASE_URL` com a **Project URL** e `VITE_SUPABASE_PUBLISHABLE_KEY` com a chave pública **anon / publishable** do Supabase. Se o projeto ainda usa a chave `anon`, pode usar `VITE_SUPABASE_ANON_KEY` no lugar da variável `PUBLISHABLE_KEY`.
3. Selecione os ambientes em que as variáveis devem estar disponíveis, incluindo **Production** (e também **Preview**/**Development**, se usados).
4. Faça um novo deploy para que o Vite incorpore as variáveis no build.

A URL do projeto e a chave `anon`/`publishable` são usadas pelo navegador e, portanto, não são segredos. A chave `service_role` é secreta: nunca a cadastre com prefixo `VITE_` nem a exponha no frontend. Mantenha o acesso aos dados protegido pelas políticas RLS do Supabase.

Execute novamente o arquivo [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor** do projeto Supabase conectado à aplicação para aplicar as alterações de conta, telefone, permissões de funcionários, classificação dos computadores, consoles PS5, inventário, módulos SAQ e configuração de turnos, incluindo o preenchimento dos campos legados ao criar perfis. O username aceita letras maiúsculas e minúsculas, números, espaços, ponto, hífen e sublinhado (3 a 30 caracteres); a unicidade não diferencia maiúsculas de minúsculas. Reexecute o schema para atualizar a validação do banco. O perfil é carregado pelo `username`; a coluna `display_name` não é necessária. Contas já existentes recebem um username de recuperação apenas se ainda não tiverem um. Funcionários legados são associados automaticamente quando o nome corresponde ao nome ou username de uma conta; os demais precisam ter uma conta marcada como **Funcionário** na tela **Equipe e usuários**.

Os acessos usam Supabase Auth. O cadastro solicita nome, e-mail, CPF, telefone, usuário e senha; CPF e usuário devem ser únicos. O telefone deve incluir DDD. Se a confirmação de e-mail estiver habilitada no Supabase, o link retorna à tela da aplicação, que valida a confirmação antes de permitir o acesso. Em **Authentication → URL Configuration** no Supabase, permita a URL da aplicação e, para desenvolvimento, `http://localhost:5173/**` em **Redirect URLs**. Funcionários, máquinas, escala e agendamentos são armazenados no Supabase. Cadastros podem ser desativados sem apagar os históricos relacionados. Bloquear uma conta também impede o acesso aos dados protegidos pelas políticas RLS.

### Criar contas pela tela de equipe

Administradores ativos podem criar usuários na aba **Equipe e usuários**. A criação é realizada pela Edge Function `admin-create-user`, que valida a sessão e o papel do administrador antes de usar a API administrativa do Supabase. Para publicar a função, vincule o Supabase CLI ao projeto e execute:

```sh
supabase functions deploy admin-create-user
supabase functions deploy admin-update-user
```

A função utiliza `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente seguro do Supabase Functions. Configure esses secrets no painel de Edge Functions caso não estejam disponíveis automaticamente. **Nunca exponha a chave `service_role` no frontend ou em variáveis `VITE_*`.** As contas criadas recebem o papel inicial `user`; um administrador pode promovê-las depois.

Na aba **Minha conta**, cada pessoa pode atualizar o username e telefone, solicitar a alteração do e-mail (que depende da confirmação do Supabase) e trocar a senha. Apenas administradores podem editar os dados, credenciais e CPF de contas de terceiros na aba **Equipe e usuários**, por uma operação protegida no Supabase. Administradores gerenciam **Categorias de máquinas**, que são as opções independentes selecionáveis nas reservas. Administradores, pessoas da Operação e funcionários ativos gerenciam computadores, consoles PS5 e o inventário de equipamentos. Computadores mantêm classificação **Pro** ou **Gamer**, especificações e jogos; consoles têm cadastro individual de jogos PS5; o inventário registra categoria, quantidade, conservação e localização. O inventário permite adicionar um item ou cadastrar vários itens diferentes em uma única operação por meio do botão **Adicionar vários**. Os cartões podem ser filtrados e editados em janelas modais. A aba **SAQ · Ajuda**, disponível a toda a equipe, organiza orientações em módulos e artigos; apenas administradores criam ou editam esse conteúdo, que aceita imagens privadas JPG, PNG, WEBP ou GIF e links HTTP(S). Reservas comuns e Corujões aceitam anexos JPG, JPEG, PNG e PDF guardados em bucket privado do Supabase Storage. A escala é salva por semana; registros existentes são associados à semana atual quando a migração é executada. Os nomes e a ordem dos turnos são fixos, enquanto início, término e responsável podem variar por dia e semana. O Corujão é opcional em cada dia. Se o término for anterior ao início, o turno encerra no dia seguinte.

O rodapé exibe os direitos reservados à **AGENCIA BASE COMUNICACAO E EVENTOS LTDA**, CNPJ **36.922.053/0001-07**. Os atalhos de SAQ e **Minha conta** ficam na parte inferior da navegação lateral.

Nos formulários de computadores e consoles, é possível renomear individualmente os jogos selecionados. A tela de login e cadastro apresenta a logomarca centralizada em destaque, sem o cartão de fundo.

Para publicar os módulos e artigos iniciais de correção de problemas de Windows e jogos competitivos atribuídos ao usuário Brenno, execute [`supabase/seed_saq_brenno.sql`](./supabase/seed_saq_brenno.sql) no SQL Editor depois de aplicar o schema. O script é idempotente e interrompe a execução se não encontrar o perfil de Brenno.

Agendamentos e escala que já estavam salvos no `localStorage` do navegador não são importados automaticamente; faça uma cópia antes da configuração se precisar migrar esses dados.
