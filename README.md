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

   As contas criadas pela aba **Criar conta** recebem automaticamente o papel `user`, com acesso somente de visualização. Apenas um administrador deve promover uma conta para `admin`.
4. Copie a **Project URL** e a chave pública **anon / publishable** em **Project Settings → API**.
5. Na raiz do projeto, crie `.env.local` com:

   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sua_chave_publica_publishable
   ```

   Também é aceito `VITE_SUPABASE_ANON_KEY` para projetos que ainda usam a chave `anon`. O `.env.local` é ignorado pelo Git. Reinicie o servidor (`npm run dev`) após alterar as variáveis.

Use somente a chave pública `anon`/`publishable` no navegador. **Nunca coloque `service_role` ou outra chave secreta em variáveis `VITE_*`**. A proteção dos dados é feita pelas políticas RLS instaladas pelo schema.

Os acessos usam Supabase Auth. O cadastro solicita nome, e-mail, CPF, usuário e senha; CPF e usuário devem ser únicos. Se a confirmação de e-mail estiver habilitada no Supabase, a pessoa deve confirmar o endereço antes de entrar. Funcionários, máquinas, escala e agendamentos são armazenados no Supabase. Cadastros podem ser desativados sem apagar os históricos relacionados.

Agendamentos e escala que já estavam salvos no `localStorage` do navegador não são importados automaticamente; faça uma cópia antes da configuração se precisar migrar esses dados.
