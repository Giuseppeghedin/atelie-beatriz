# Beatriz Espindola · Gestão

Aplicativo de gestão, serviços, precificação, agenda e contatos, com execução local e adaptação para Cloudflare Workers. A identidade em azul e rosa e a marca em vetor foram redesenhadas a partir da fotografia do papel timbrado. O redesenho é aproximado; o arquivo original da marca pode substituir `brand.svg` sem mudar o sistema.

## Executar

Requer Node.js 22 ou superior. Não há pacotes para instalar.

```powershell
node server.cjs
```

Abra http://127.0.0.1:4173. Use sempre esse mesmo endereço para conservar a preferência de tema e os cookies. `iniciar.ps1` também inicia o servidor. Para encerrar, use Ctrl+C.

## Primeiro acesso

1. Entre com usuário **admin** e senha **admin**. A tela pede somente usuário e senha.
2. Em **Minha conta**, troque a senha inicial por uma senha pessoal de 10 a 128 caracteres. A nova senha fica salva e continua válida após reiniciar o servidor; admin/admin deixa de funcionar.
3. O tour de primeiros passos abre automaticamente as telas reais, com balões e destaques. A primeira visita deve ser concluída para liberar a interface.
4. Em **Cadastros → Usuários e acessos**, crie as demais contas e ajuste os dados do administrador.

A conta inicial só é criada quando ainda não existe nenhum usuário. Reiniciar ou atualizar o sistema nunca redefine uma senha existente. O primeiro login também preserva o planejamento da versão anterior salvo no mesmo endereço e navegador. Para trazer dados do site publicado, exporte na origem e importe aqui.

## Perfis

- **Administrador:** planejamento, contatos e gestão dos acessos.
- **Editor:** planejamento e contatos; não gerencia contas.
- **Consulta:** visualização do planejamento e dos contatos, sem alterações.

Todas as contas compartilham o mesmo planejamento e os mesmos contatos. As permissões são verificadas pelo servidor, além dos controles da interface. Pessoas e empresas são contatos; cadastrar um contato não cria acesso ao sistema.

É possível editar nome, usuário, e-mail e perfil, ativar/desativar acessos e definir uma nova senha para outro usuário. Mudanças no acesso encerram as sessões da pessoa. O administrador não pode retirar seu próprio acesso administrativo. A própria senha é alterada em Minha conta, com confirmação da senha atual. Se a única conta administradora perder a senha, não há recuperação por e-mail ou senha mestra.

## Dados e cópias

- A base está em `.data/workspace.json`, dentro desta pasta. Ela contém planejamento, contatos, contas e andamento individual do guia.
- As senhas são armazenadas como hashes scrypt com salt individual. Não ficam em texto puro.
- Sessões de até 12 horas usam cookie HttpOnly e SameSite=Strict. Reiniciar o servidor exige novo login. Escritas exigem token de sessão e origem válida.
- O servidor local escuta apenas em 127.0.0.1. A versão Cloudflare usa worker.mjs e um Durable Object com SQLite, separado da base local.
- **Exportar planejamento** gera um JSON de serviços, eventos e precificação. Não inclui contas ou contatos.
- Para uma cópia completa, desligue o servidor e copie a pasta `.data` para um destino seguro autorizado dentro de Canal Dark. Para restaurar, desligue o servidor antes de substituir a base.
- Se outra sessão tiver alterado o planejamento, o sistema impede a sobreposição silenciosa e pede exportação das alterações antes de atualizar a página.

Não apague `.data` ao atualizar o código. As fontes do Google são opcionais; fontes do sistema são usadas quando indisponíveis. O restante não depende de serviços externos.

## Arquivos

- `index.html`: estrutura e navegação.
- `style.css`: layout original adaptado às variáveis do tema.
- `brand.css` e `brand.svg`: identidade e temas claro/escuro, incluindo telas responsivas.
- `core.js`: regras, cálculos e validação do planejamento.
- `app.js`: serviços, agenda, preços e exportação/importação do planejamento.
- `workspace.js`: login, perfis, contatos, contas e preferência de tema.
- `tour-steps.js`: etapas do tour compartilhadas com o servidor e adaptadas ao perfil.
- `tour.js` e `tour.css`: destaques, balões, navegação orientada e central Primeiros passos.
- `backend.cjs`: autenticação, permissões e persistência local.
- `server.cjs`: inicialização do servidor.
- `backups/antes-identidade-e-acessos`: cópia dos arquivos anteriores à atualização.

Após salvar alterações de interface, atualize o navegador. Alterações no servidor exigem reiniciá-lo.

## Verificar

```powershell
node --test backend.test.cjs tour.test.cjs worker.test.mjs test/core.test.mjs
```

Os testes usam somente arquivos isolados em `.test-data`, sem alterar a base real. Cobrem login, migração inicial, permissões, contatos, validação, concorrência de edições, CSRF, troca de senha, revogação de sessões e reinício.

Para repetir a conferência visual isolada, execute `node preview-test.cjs` e abra http://127.0.0.1:4174. Esse ambiente tem dados fictícios e não é a base de trabalho. O usuário `demo` tem senha de demonstração `demonstracao-local-2026`, usada somente nessa base separada.

## Tour de primeiros passos

A primeira visita guiada é obrigatória por usuário. O novo tour tem seu próprio progresso e aparece uma vez após esta atualização, mesmo para quem concluiu o guia anterior. Ele não altera senhas nem registros existentes.

A pessoa clica nos módulos indicados e acompanha balões sobre os controles reais. O percurso do administrador tem 16 etapas; Editor e Consulta recebem apenas as etapas disponíveis ao seu perfil. O formulário de serviço é aberto para apresentação e fechado por Cancelar: nenhum serviço ou contato de exemplo é salvo.

O progresso fica no servidor, por conta. Fechar a página, sair ou reiniciar o servidor permite retomar a etapa salva, inclusive quando ela apresenta o formulário. A primeira visita não tem botão Pular; Sair da conta continua disponível. Concluir libera o uso normal. Depois, Primeiros passos → Refazer tour guiado oferece uma revisão que pode ser fechada sem perder a conclusão.

Balões reposicionam-se com rolagem e redimensionamento e funcionam sobre o formulário, nos temas claro e escuro. Tab percorre os controles do guia e o alvo destacado. Escape fecha somente a revisão opcional.

## Publicação no Cloudflare

Repositório: https://github.com/Giuseppeghedin/atelie-beatriz. Worker: `atelie-beatriz`, conta `8bfaff0261f945fa5e91dc4392060086`. A troca do subdomínio workers.dev é uma configuração da conta no painel, independente do nome do Worker. Antes de trocá-lo, confira outros Workers afetados.

A publicação deve usar o build completo, nunca somente copiar a interface. O Worker atende as APIs e o binding WORKSPACE persiste contas, contatos, planejamento, sessões e progresso do guia em SQLite. Reiniciar o objeto ou publicar nova versão não redefine o banco.

1. Execute `npm run build` para verificar código, testes e preparar a pasta pública dist.
2. Execute `node scripts/prepare-seed.mjs` para gerar a base inicial privada a partir de .data/workspace.json. O arquivo deploy-private/bootstrap.json fica ignorado pelo Git.
3. Autentique-se no Cloudflare com a conta indicada e configure o segredo BOOTSTRAP_DATA com esse JSON privado antes de liberar o uso da nova versão. Esse segredo é usado somente se o banco ainda não existe; nunca sobrescreve uma base inicializada.
4. Execute `npm run deploy`. A primeira publicação cria o Durable Object SQLite indicado em wrangler.jsonc.
5. Confira /healthz, o login existente, os cadastros e a retomada do guia no endereço retornado. O endpoint /healthz informa o SHA enviado pelo build Cloudflare.

A configuração online não oferece a inicialização pública admin/admin: o acesso do administrador deve vir da base privada preparada. Publicar o código sem BOOTSTRAP_DATA deixa as APIs indisponíveis, com erro de configuração, em vez de abrir a criação da conta para visitantes. O login local continua com o comportamento solicitado, incluindo admin/admin somente antes da criação da primeira conta.

A pasta pública contém apenas uma lista explícita de HTML, estilos, scripts da interface, logo e healthz. Nunca envie .data, .test-data, deploy-private, verificacao ou backups ao repositório ou aos assets públicos. A base local não se sincroniza automaticamente com a nuvem; depois da publicação, as duas bases são independentes.

## Commit e deploy automáticos

Cada push na branch main executa .github/workflows/cloudflare.yml: validação, testes, build, conferência do armazenamento privado, deploy e verificação do SHA publicado em /healthz. Há execução manual pela aba Actions. Apenas uma publicação roda por vez.

O GitHub Actions precisa do segredo CLOUDFLARE_API_TOKEN, autorizado para editar Workers na conta indicada em wrangler.jsonc. O token nunca deve ser adicionado ao código. A conexão do Codex com o GitHub não fornece automaticamente essa credencial Cloudflare.

A primeira publicação precisa de BOOTSTRAP_DATA já configurado no Cloudflare, ou de uma base online inicializada. O workflow não transfere a base local nem cria uma conta pública padrão. Quando a configuração falta, a execução para antes do deploy.

Depois de verificar o deploy, o workflow troca o subdomínio da conta de gemba-lean para beatriz-espindola somente se não houver outros Workers afetados. Se houver, a publicação fica concluída, mas a troca é interrompida para uma decisão explícita do proprietário.
