/* Shared route through the actual interface. No sample records are created. */
(() => {
  const VERSION = 1;
  function steps(role) {
    const edit = role !== 'viewer';
    return [
      {id:'open-dashboard', module:'Visão geral', page:'inicio', target:'#navigation [data-page="inicio"]', click:true, resultPage:'inicio', title:'Comece pela visão geral', text:'Este será seu ponto de partida. Clique em Visão geral no menu destacado para conhecer o resumo do seu trabalho.', action:'Clique em Visão geral'},
      {id:'dashboard', module:'Visão geral', page:'inicio', target:'#main .stats-grid', title:'Seu mês em um olhar', text:'Aqui você acompanha serviços, receita prevista, tempo de execução e receita confirmada. As setas ao lado do mês mudam o período. Previsto é uma intenção; confirmado e realizado entram na receita confirmada.'},
      {id:'open-services', module:'Serviços', page:'inicio', target:'#navigation [data-page="servicos"]', click:true, resultPage:'servicos', title:'Conheça o seu portfólio', text:'Agora vamos aos serviços. Cada entrega reúne descrição, tempo e forma de cobrança em um só lugar.', action:'Clique em Meus serviços'},
      ...(edit ? [
        {id:'new-service', module:'Serviços', page:'servicos', target:'[data-action="new-service"]', click:true, result:'#editor[open] #service-form', title:'Abra um serviço por dentro', text:'Clique em Novo serviço para conhecer o formulário. Nesta visita, vamos apenas olhar os campos; você não precisa criar nem salvar um cadastro.', action:'Clique em Novo serviço'},
        {id:'service-fields', module:'Serviços', page:'servicos', dialog:'service', target:'#service-form .form-grid', title:'Defina o que você entrega', text:'O nome, a categoria e a descrição explicam seu serviço. Mais abaixo, registre execução, preparação, pós e viagem. Zero significa que a etapa não se aplica; vazio significa que o tempo ainda está a definir. O preço pode ser por sessão, encontro, apresentação, entrega ou mês.'},
        {id:'close-service', module:'Serviços', page:'servicos', dialog:'service', target:'#service-form [data-action="close"]', click:true, resultClosed:true, title:'Volte sem criar um registro', text:'Quando estiver usando o sistema, Salvar serviço confirma os dados. Agora clique em Cancelar para seguir o tour sem criar um serviço.', action:'Clique em Cancelar'},
      ] : [
        {id:'read-services', module:'Serviços', page:'servicos', target:'#service-grid', title:'Todas as entregas, organizadas', text:'Os cartões mostram o escopo, o preço e o tempo de cada serviço. Use a busca e os filtros para localizar uma entrega. Seu perfil de consulta permite acompanhar as informações sem alterá-las.'},
      ]),
      {id:'open-pricing', module:'Precificação', page:'servicos', target:'#navigation [data-page="precos"]', click:true, resultPage:'precos', title:'Entenda como o preço é formado', text:'Vamos conferir os parâmetros que ajudam a calcular o valor do seu trabalho.', action:'Clique em Precificação'},
      {id:'pricing', module:'Precificação', page:'precos', target:'#settings-form', title:'O valor do seu tempo', text:edit ? 'Aqui você informa custo por hora, tributos, taxas e margem. Com os tempos e custos diretos do serviço completos, o sistema calcula uma sugestão. O valor praticado só muda quando você escolhe aplicar o cálculo. Não é necessário preencher nada durante o tour.' : 'Este painel mostra os parâmetros usados na sugestão de preço: custo por hora, tributos, taxas e margem. Ao lado, compare os preços dos serviços. Seu perfil permite consultar esses valores.'},
      {id:'open-agenda', module:'Agenda', page:'precos', target:'#navigation [data-page="agenda"]', click:true, resultPage:'agenda', title:'Dê espaço às suas entregas', text:'A agenda conecta datas, serviços e horários. Clique no módulo para conhecer as formas de visualizar seus compromissos.', action:'Clique em Agenda'},
      {id:'agenda', module:'Agenda', page:'agenda', target:'.calendar-toolbar .segmented', title:'Mês, semana ou lista', text:edit ? 'Escolha a visualização que combina com sua rotina. Novo compromisso abre o agendamento: selecione serviço, data, horário e situação. Horários conflitantes são avisados antes de salvar. A proposta de 2027 cria sugestões previstas somente após sua confirmação.' : 'Você pode alternar entre mês, semana e lista para consultar as entregas. Compromissos previstos, confirmados e realizados mostram o andamento do planejamento.'},
      {id:'open-people', module:'Cadastros', page:'agenda', target:'#navigation [data-page="cadastros"]', click:true, resultPage:'cadastros', title:'Organize as suas conexões', text:'Pessoas, empresas e parceiros têm um lugar próprio. Vamos conhecer a área de cadastros.', action:'Clique em Cadastros'},
      {id:'people', module:'Cadastros', page:'cadastros', target:'.registry-panel', title:'Contato e acesso são coisas diferentes', text:edit ? 'Novo cadastro adiciona uma pessoa, empresa ou parceiro à sua lista. Use Gerenciar para editar os dados. Cadastrar um contato não cria uma conta nem permite entrar no sistema.' : 'Aqui ficam os contatos de pessoas, empresas e parceiros. Cadastrar um contato não cria uma conta de acesso. Seu perfil permite consultar a lista e usar a busca.'},
      ...(role === 'admin' ? [
        {id:'open-users', module:'Acessos', page:'cadastros', target:'[data-work="registry-tab"][data-tab="users"]', click:true, result:'[data-tab="users"][aria-selected="true"]', title:'Agora, quem pode entrar?', text:'Somente administradores gerenciam as contas. Abra a aba Usuários e acessos para conhecer as permissões.', action:'Clique em Usuários e acessos'},
        {id:'users', module:'Acessos', page:'cadastros', usersTab:true, target:'.registry-panel', title:'Uma permissão para cada pessoa', text:'Novo usuário cria uma conta. Administrador gerencia tudo; Editor altera planejamento e contatos; Consulta apenas visualiza. Em Gerenciar, você edita o acesso, define uma nova senha para outra pessoa ou desativa a conta.'},
      ] : []),
      {id:'theme', module:'Sua rotina', page:'cadastros', target:'.topbar [data-work="theme"]', click:true, title:'Deixe o espaço com a sua cara', text:'Clique na lua ou no sol para experimentar os temas claro e escuro. Sua preferência fica salva neste navegador.', action:'Clique no botão de tema'},
      {id:'finish', module:'Tudo pronto', page:'inicio', target:'.topbar', title:'Agora, o planejamento é seu', text:'Em Minha conta, você troca a senha e encontra os backups. No celular, use o ícone de pessoas no topo. A seta de saída encerra a sessão. Para rever esta visita, abra Primeiros passos no menu. Conclua abaixo para liberar o uso do sistema.', final:true},
    ];
  }
  function progress(user) {
    const value = user.tour;
    if (value?.version === VERSION && value.role === user.role && Number.isInteger(value.index) && value.index >= 0 && value.index < steps(user.role).length) return value;
    return {version:VERSION, role:user.role, index:0, complete:false};
  }
  const api = {VERSION, steps, progress};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.WorkspaceTourSteps = api;
})();
