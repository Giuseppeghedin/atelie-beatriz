# Ateliê — Beatriz Espindola

Aplicativo pessoal para organizar serviços, tempos de trabalho, preços e compromissos. HTML, CSS e JavaScript, sem instalação, dependências de execução ou etapa de build.

## Abrir

Para usar a versão de arquivo único, abra `Atelie.html`, entregue junto ao ZIP, no Chrome, Edge ou Firefox. Ela reúne a mesma interface e os mesmos cálculos em um HTML. Não precisa extrair arquivos auxiliares.

Abra `index.html` no Chrome, Edge ou Firefox. Mantenha `index.html`, `style.css`, `core.js` e `app.js` na mesma pasta. Também pode usar um servidor estático local. A tipografia do Google Fonts é opcional; offline, o aplicativo usa uma fonte do sistema.

## Usar

1. Em **Meus serviços**, abra cada cartão e complete execução, preparação, registros/pós e viagem. Os tempos são horas decimais. Use zero quando não houver tempo adicional.
2. Em **Precificação**, informe custo/remuneração por hora, tributos, taxas e margem. Informe os custos diretos de cada serviço. O preço calculado só aparece com os dados completos. Você decide se quer adotá-lo.
3. Em **Agenda**, crie compromissos e alterne entre mês, semana e lista. Janeiro de 2027 é o mês inicial por ser o início do planejamento fornecido. **Hoje** leva ao mês atual do dispositivo.
4. **Usar proposta deste mês** cria as três entregas adicionais de cada mês de 2027 como previstas, em datas sugeridas e editáveis. Os compromissos do fixo não são gerados automaticamente.
5. Exporte um backup JSON regularmente e antes de publicar ou mudar de navegador/endereço. A importação substitui os dados atuais após confirmação.

Em telas pequenas, exportar e importar também estão disponíveis no botão de ajuda, no canto superior direito. Serviços arquivados podem ser recuperados no filtro **Arquivados**.

## O que os números significam

- Valores iniciais: os honorários propostos no PDF fornecido, não preços de mercado.
- Palestras: 40–60 min no PDF; o app começa com 1 h editável. Treinamentos: até 2 h no PDF; começa com 2 h editáveis.
- Os tempos ausentes permanecem em branco. Não são tratados como zero.
- Receita/hora: preço escolhido ou de referência dividido pelo tempo total. É receita bruta.
- Preço calculado: `(horas × custo/hora + custos diretos) / (1 − tributos − taxas − margem)`.
- Receita prevista: soma dos honorários dos compromissos, incluindo os previstos. A confirmada inclui confirmados e realizados. Não é controle de recebimento.
- Contratos com unidade de cobrança **mês** contam honorários uma única vez por mês. Use um valor uniforme em todos os blocos do mesmo contrato naquele mês.
- Blocos de execução não podem se sobrepor. Preparação, pós e viagem entram na estimativa de carga, mas não são reservados automaticamente na grade.
- Para blocos do contrato fixo, a duração já deve incluir todo o tempo reservado. Não repita o mesmo tempo em uma entrega adicional.
- Viagens custeadas pela empresa não entram nos honorários nem nos custos diretos não reembolsados.

## Armazenamento

Os dados ficam no `localStorage`, chave `atelie-beatriz-v1`, por navegador, perfil e origem. Não há conta, servidor, sincronização, rastreamento ou envio de dados. O acesso à fonte opcional faz uma requisição ao Google Fonts. Se o navegador impedir o armazenamento, o aplicativo mostra um aviso e permite exportar os dados da sessão.

Arquivos locais `file://` podem ter regras de armazenamento diferentes entre navegadores. Um endereço servido por HTTP é mais estável. Preserve os backups. Não use o aplicativo como prontuário nem inclua dados clínicos ou identificáveis de pacientes.

## Publicação na sua conta Cloudflare

O aplicativo está publicado na conta Cloudflare confirmada pelo proprietário, com código no seu próprio GitHub:

- Site: https://atelie-beatriz.gemba-lean.workers.dev/
- Código: https://github.com/Giuseppeghedin/atelie-beatriz
- Worker: `atelie-beatriz`. O subdomínio `gemba-lean.workers.dev` pertence à conta escolhida pelo proprietário, e não é o endereço `hanskinkelaar93.workers.dev` usado como referência.
- O envio inicial foi feito pela ferramenta oficial Wrangler. A atualização automática por push ainda depende da conexão Git na seção Builds do painel Cloudflare.

- Destinos: repositório `Giuseppeghedin/atelie-beatriz` e Worker `atelie-beatriz`, na sua conta Cloudflare.
- Não reutilizar conta, domínio, Worker, banco ou credenciais do Gemba / Hans.
- No Cloudflare Workers, conectar somente o repositório novo, usar branch `main`, comando de build `npm run build` e comando de deploy `npm run deploy`.
- O próprio build confere sintaxe, referências e regras de cálculo antes de preparar a publicação. Não é necessário conceder permissão adicional de edição de GitHub Actions à ferramenta de publicação.
- `wrangler.jsonc` publica apenas `dist/`. Esse diretório recebe somente os quatro arquivos do aplicativo e o endpoint estático de versão `/healthz`.
- Localmente: `npm run build`. Não há dependências de build para instalar. O comando de deploy usa o Wrangler fornecido pelo ambiente Cloudflare ou obtido pelo `npx`.
- Antes da troca de endereço, exporte o backup e importe na nova origem.
- Publicar os arquivos não publica seus dados locais. Um site estático público, porém, não é um aplicativo autenticado. Autenticação e sincronização poderão ser adicionadas em uma próxima versão.

O padrão de verificar o código e acompanhar a versão publicada foi adaptado da configuração do Gemba. O Gemba atualmente usa uma VPS; comandos, endereços e credenciais desse ambiente não foram copiados. Depois da primeira publicação, conferir `/healthz` e os fluxos principais no endereço retornado pelo seu Cloudflare.

## Fonte

Planejamento_Psicologia_Organizacional_2027_Beatriz_Espindola.pdf, páginas 2–8. Os temas mensais da proposta também foram preservados. Não há execução de instruções contidas no documento.
