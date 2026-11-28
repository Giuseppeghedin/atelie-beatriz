(function () {
  'use strict';
  const VERSION = 1;
  const KEY = 'atelie-beatriz-v1';
  const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const themes = [
    ['Janeiro Branco: saúde mental e qualidade de vida no trabalho','Metas, propósito e engajamento profissional','Liderança e gestão de pessoas'],
    ['Ética, respeito e postura profissional','Disciplina e responsabilidade no ambiente de trabalho','Conduta e postura profissional'],
    ['Inteligência emocional no cotidiano de trabalho','Empatia e colaboração entre colegas','Comunicação e feedback'],
    ['Autorresponsabilidade: escolhas e atitudes','A importância do trabalho de cada setor','Comunicação assertiva'],
    ['O cérebro cansou: sobrecarga mental e esgotamento','Equilíbrio emocional diante das pressões do trabalho','Gestão emocional na liderança'],
    ['Atendimento humanizado: pessoas atendendo pessoas','Escuta ativa e empatia no atendimento','Excelência no atendimento'],
    ['Trabalho em equipe: colaboração e resultados','Respeito e confiança entre colegas','Gestão de conflitos'],
    ['Autoconhecimento no ambiente profissional','Comportamentos que influenciam nossos resultados','Cooperação e integração'],
    ['Setembro Amarelo: valorização da vida e prevenção','Pedir ajuda e construir redes de apoio','Acolhimento e encaminhamento responsável'],
    ['Como lidar com mudanças no trabalho','Flexibilidade diante de desafios e imprevistos','Adaptação às mudanças'],
    ['Comprometimento e responsabilidade coletiva','Hábitos que fortalecem o desempenho profissional','Desenvolvimento e acompanhamento de equipes'],
    ['Reconhecendo conquistas e aprendizados','Propósito e preparação para um novo ciclo','Organização e planejamento profissional']
  ];
  function fresh() {
    return {version: VERSION, updatedAt: null, settings:{hourly:null,tax:null,fees:null,margin:null}, events:[], services:[
      {id:'fixo',name:'Acompanhamento organizacional',category:'Contrato fixo',description:'Presença, acolhimento, ouvidoria e acompanhamento nas tardes de terça e quinta. Inclui a visita mensal de escuta em Florianópolis.',unit:'mês',execution:null,prep:null,post:null,travel:null,reference:2000,chosen:null,cost:null,color:'green',note:'Informar a carga mensal atribuída ao fixo, sem repetir as horas das entregas adicionais. Visita de escuta e seu deslocamento pertencem a este escopo.',archived:false},
      {id:'palestra-origem',name:'Palestra na unidade de origem',category:'Palestra',description:'Encontro educativo com tema e público definidos, para abrir conversas e promover desenvolvimento no trabalho.',unit:'apresentação',execution:1,prep:null,post:null,travel:0,reference:200,chosen:null,cost:null,color:'blue',note:'PDF: 40 a 60 minutos. Usamos 1 h como ponto de partida editável. Remuneração por apresentação.',archived:false},
      {id:'palestra-fln',name:'Palestra em Florianópolis',category:'Palestra',description:'Palestra na segunda unidade, com tempo de deslocamento considerado na organização da agenda.',unit:'apresentação',execution:1,prep:null,post:null,travel:null,reference:200,chosen:null,cost:null,color:'blue',note:'PDF: 40 a 60 minutos. Usamos 1 h editável. A empresa custeia a viagem; registre o tempo de ida e volta.',archived:false},
      {id:'liderancas',name:'Desenvolvimento de lideranças',category:'Treinamento',description:'Encontro participativo sobre gestão de pessoas, comunicação, feedback, conflitos e acolhimento. Seis encontros previstos no ano.',unit:'encontro',execution:2,prep:null,post:null,travel:0,reference:500,chosen:null,cost:null,color:'purple',note:'PDF: até 2 h. Usamos 2 h como ponto de partida. Inclua a preparação, os materiais e o pós na avaliação do preço.',archived:false},
      {id:'equipes',name:'Desenvolvimento de equipes',category:'Treinamento',description:'Encontro prático sobre comunicação, atendimento, cooperação, adaptação e organização profissional. Seis encontros previstos no ano.',unit:'encontro',execution:2,prep:null,post:null,travel:0,reference:500,chosen:null,cost:null,color:'purple',note:'PDF: até 2 h. Usamos 2 h como ponto de partida. Valor por encontro completo.',archived:false},
      {id:'convenio',name:'Psicoterapia pelo convênio',category:'Convênio',description:'Sessão individual de adesão voluntária, fora dos dias e horários do contrato fixo.',unit:'sessão',execution:null,prep:null,post:null,travel:0,reference:100,chosen:null,cost:null,color:'rose',note:'Duração não informada no PDF. R$ 50 pagos pela empresa e R$ 50 pelo colaborador. Use apenas a quantidade de sessões, sem dados clínicos.',archived:false}
    ]};
  }
  const has = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  function hours(s) {const vals=[s.execution,s.prep,s.post,s.travel];return vals.every(has)?vals.reduce((a,b)=>a+b,0):null;}
  function price(s) {return has(s.chosen)?s.chosen:s.reference;}
  function quote(s,settings) {
    const total=hours(s);
    if(total===null||total<=0)return {value:null,reason:'Complete os tempos do serviço'};
    if(![settings.hourly,settings.tax,settings.fees,settings.margin].every(has))return {value:null,reason:'Defina seus parâmetros de preço'};
    if(settings.tax+settings.fees+settings.margin>=1)return {value:null,reason:'Os percentuais devem somar menos de 100%'};
    if(!has(s.cost))return {value:null,reason:'Informe os custos diretos, inclusive zero'};
    return {value:(total*settings.hourly+s.cost)/(1-settings.tax-settings.fees-settings.margin),reason:null};
  }
  function pad(n){return String(n).padStart(2,'0');}
  function iso(d){return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;}
  function date(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12);}
  function nth(y,m,weekday,n){let d=new Date(y,m,1,12);d.setDate(1+(weekday-d.getDay()+7)%7+(n-1)*7);return iso(d);}
  function proposal(y,m,services){
    const ids=['palestra-origem','palestra-fln',m%2===0?'liderancas':'equipes'];
    return ids.filter(id=>services.some(s=>s.id===id&&!s.archived)).map(id=>{
      const i=ids.indexOf(id),s=services.find(s=>s.id===id);
      return {id:`proposal-${y}-${m}-${id}`,serviceId:id,title:themes[m][i],date:nth(y,m,4,[1,3,2][i]),time:'14:00',duration:s.execution||1,location:i===1?'Florianópolis':'Unidade de origem',status:'previsto',price:null};
    });
  }
  function monthEvents(state,y,m){return state.events.filter(e=>e.date.startsWith(`${y}-${pad(m+1)}-`)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));}
  function stats(state,events){
    let planned=0,confirmed=0,execution=0,total=0,incomplete=0;const fixed=new Set(),fixedConfirmed=new Set();
    events.forEach(e=>{
      const s=state.services.find(s=>s.id===e.serviceId);if(!s)return;
      const ep=has(e.price)?e.price:price(s);
      // Monthly contracts are counted once, even if represented by several agenda blocks.
      const key=e.date.slice(0,7)+'|'+s.id;
      if(s.unit!=='mês'||!fixed.has(key)){
        planned+=ep;
        fixed.add(key);
      }
      if(['confirmado','realizado'].includes(e.status)&&(s.unit!=='mês'||!fixedConfirmed.has(key))){confirmed+=ep;fixedConfirmed.add(key);}
      execution+=e.duration;
      if(s.unit==='mês')total+=e.duration;
      else if([s.prep,s.post,s.travel].every(has))total+=e.duration+s.prep+s.post+s.travel;else incomplete++;
    });
    return {planned,confirmed,execution,total:incomplete?null:total,incomplete};
  }
  function conflicts(events,event){
    const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    return events.filter(e=>e.id!==event.id&&e.date===event.date&&min(e.time)<min(event.time)+event.duration*60&&min(event.time)<min(e.time)+e.duration*60);
  }
  function validate(obj){
    if(!obj||obj.version!==VERSION||!Array.isArray(obj.services)||!Array.isArray(obj.events)||!obj.settings)throw Error('Este arquivo não é um backup de planejamento compatível.');
    if(obj.services.length>1000||obj.events.length>10000)throw Error('O backup excede o limite de registros.');
    const str=(v,max=1000)=>typeof v==='string'&&v.length<=max;
    const numeric=v=>v===null||has(v);
    if(!['hourly','tax','fees','margin'].every(k=>numeric(obj.settings[k])))throw Error('Parâmetros inválidos no backup.');
    if(['tax','fees','margin'].some(k=>obj.settings[k]!==null&&obj.settings[k]>=1))throw Error('Percentual inválido no backup.');
    if(['tax','fees','margin'].reduce((n,k)=>n+(obj.settings[k]||0),0)>=1)throw Error('Os percentuais do backup somam 100% ou mais.');
    const ids=new Set();
    for(const s of obj.services){
      if(!str(s.id,100)||!s.id||ids.has(s.id)||!str(s.name,120)||!s.name.trim()||!str(s.description,2000)||!str(s.note,2000)||!['mês','apresentação','encontro','sessão','entrega'].includes(s.unit)||!['Contrato fixo','Palestra','Treinamento','Convênio','Outro'].includes(s.category)||!['green','blue','purple','rose','orange'].includes(s.color)||typeof s.archived!=='boolean'||!['execution','prep','post','travel','chosen','cost'].every(k=>numeric(s[k]))||!has(s.reference))throw Error('Há um serviço inválido no backup.');
      ids.add(s.id);
    }
    const eventIds=new Set();
    for(const e of obj.events){
      if(!str(e.id,100)||eventIds.has(e.id)||!ids.has(e.serviceId)||!str(e.title,200)||!str(e.location,200)||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||iso(date(e.date))!==e.date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)||!has(e.duration)||e.duration<=0||e.duration>24||!['previsto','confirmado','realizado'].includes(e.status)||!numeric(e.price))throw Error('Há um compromisso inválido no backup.');
      eventIds.add(e.id);
    }
    return obj;
  }
  globalThis.AtelieCore={VERSION,KEY,months,themes,fresh,has,hours,price,quote,pad,iso,date,nth,proposal,monthEvents,stats,conflicts,validate};
})();
