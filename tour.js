/* Guided, resumable first visit over the live screens. */
(() => {
  'use strict';
  const W = Workspace, D = WorkspaceTourSteps, $ = s => document.querySelector(s);
  const T = window.WorkspaceTour = {active:false, busy:false, replay:false, index:0, loaded:false};
  let route = [], root, target, card, error = '', frame, preparing = false, stepKey = '', previousFocus;
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(v,hi));
  const current = () => route[T.index];
  const page = () => location.hash.slice(1);
  const nextFrame = () => new Promise(resolve=>requestAnimationFrame(resolve));
  function mount() {
    if (!root) {
      root = document.createElement('div'); root.id='workspace-tour'; root.setAttribute('popover','manual');
      root.innerHTML='<div class="tour-shade tour-shade-top"></div><div class="tour-shade tour-shade-left"></div><div class="tour-shade tour-shade-right"></div><div class="tour-shade tour-shade-bottom"></div><div class="tour-ring" aria-hidden="true"></div><section class="tour-card" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-description" tabindex="-1"></section>';
      card = root.querySelector('.tour-card');
    }
    const parent = $('#editor[open]') || document.body;
    if (root.parentElement !== parent) {
      if (root.matches(':popover-open')) root.hidePopover();
      parent.append(root);
    }
    if (!root.matches(':popover-open')) root.showPopover();
  }
  function copy() {
    const s=current(); if(!s)return;
    card.dataset.index=String(T.index);
    card.innerHTML=`<div class="tour-meta"><span>${T.replay?'REVER O TOUR':'PRIMEIRA VISITA'} <b>· ${W.esc(s.module)}</b></span>${T.replay?'<button class="tour-dismiss" data-tour="close" aria-label="Fechar tour">×</button>':''}</div><div class="tour-count">${T.index+1} de ${route.length}</div><h2 id="tour-title">${W.esc(s.title)}</h2><p id="tour-description">${W.esc(s.text)}</p><div class="tour-progress" role="progressbar" aria-label="Progresso do tour" aria-valuemin="0" aria-valuemax="${route.length}" aria-valuenow="${T.index+1}"><span style="width:${(T.index+1)/route.length*100}%"></span></div>${error?`<p class="tour-error" role="alert">${W.esc(error)}</p><button class="text-button" data-tour="retry">Tentar novamente</button>`:''}<div class="tour-controls"><button class="btn small" data-tour="back" ${T.index===0||T.busy?'disabled':''}>← Voltar</button>${s.click?`<span class="tour-action">${W.icon('chevron-right')} ${T.busy?'Salvando etapa…':W.esc(s.action)}</span>`:`<button class="btn primary small" data-tour="${s.final?'finish':'next'}" ${T.busy||!target?'disabled':''}>${T.busy?'Salvando…':s.final?'Concluir tour':'Entendi, continuar'} ${s.final?'✓':'→'}</button>`}</div><div class="tour-foot"><span>${T.replay?'Explore novamente, no seu ritmo.':'Percorra o guia para liberar o seu espaço.'}</span>${T.replay?'':'<button data-tour="logout">Sair da conta</button>'}</div>`;
  }
  function setBox(el,x,y,width,height) { Object.assign(el.style,{left:x+'px',top:y+'px',width:Math.max(0,width)+'px',height:Math.max(0,height)+'px'}); }
  function position() {
    if(!T.active||!root||!card)return;
    const width=innerWidth,height=innerHeight, r=target?.isConnected?target.getBoundingClientRect():null;
    const valid=r&&r.width>0&&r.height>0&&r.bottom>0&&r.top<height&&r.right>0&&r.left<width;
    const box=valid?{left:clamp(r.left-6,4,width-4),right:clamp(r.right+6,4,width-4),top:clamp(r.top-6,4,height-4),bottom:clamp(r.bottom+6,4,height-4)}:{left:0,right:width,top:0,bottom:0};
    setBox(root.querySelector('.tour-shade-top'),0,0,width,box.top);
    setBox(root.querySelector('.tour-shade-left'),0,box.top,box.left,box.bottom-box.top);
    setBox(root.querySelector('.tour-shade-right'),box.right,box.top,width-box.right,box.bottom-box.top);
    setBox(root.querySelector('.tour-shade-bottom'),0,box.bottom,width,height-box.bottom);
    const ring=root.querySelector('.tour-ring'); ring.hidden=!valid; setBox(ring,box.left,box.top,box.right-box.left,box.bottom-box.top);
    card.style.width=Math.min(365,width-24)+'px';
    card.style.maxHeight=Math.max(160,height-24)+'px';
    if(width<600&&valid&&current()?.click){
      card.style.maxHeight=Math.max(130,Math.max(box.top-24,height-box.bottom-24))+'px';
    }
    const cw=card.offsetWidth,ch=card.offsetHeight;
    let x=(width-cw)/2,y=(height-ch)/2,side='center';
    if(valid){
      if(width-box.right>=cw+26){x=box.right+18;y=clamp(box.top,12,height-ch-12);side='right';}
      else if(box.left>=cw+26){x=box.left-cw-18;y=clamp(box.top,12,height-ch-12);side='left';}
      else if(height-box.bottom>=ch+24){x=clamp(box.right-cw,12,width-cw-12);y=box.bottom+16;side='below';}
      else if(box.top>=ch+24){x=clamp(box.right-cw,12,width-cw-12);y=box.top-ch-16;side='above';}
      else{x=clamp(box.left,12,width-cw-12);y=height-ch-12;side='docked';}
    }
    if(width<600){
      x=12;y=height-ch-12;side='docked';
      if(valid&&current()?.click&&box.bottom>y-12){y=box.top-ch-16;side='above';}
    }
    Object.assign(card.style,{left:Math.round(x)+'px',top:Math.round(Math.max(12,y))+'px'});
    card.dataset.side=side;
  }
  function schedulePosition(){cancelAnimationFrame(frame);frame=requestAnimationFrame(position);}
  function focusStep(){
    const element=current()?.click&&target?target:card.querySelector('[data-tour="next"],[data-tour="finish"]')||card;
    element.focus({preventScroll:true});
  }
  async function show() {
    if(!T.active||T.busy||preparing)return;
    preparing=true;
    try {
      const s=current(); if(!s)return;
      if(page()!==s.page){location.hash=s.page;return;}
      if(!W.tourUI)return;
      if(s.dialog){if(!$('#editor[open] #service-form'))W.tourUI.openService();}
      else if($('#editor[open]')){if(root?.matches(':popover-open'))root.hidePopover();if(root)document.body.append(root);W.tourUI.close();}
      if(s.id==='people')W.tourUI.registry('people');
      if(s.usersTab)W.tourUI.registry('users');
      await nextFrame();
      if(!T.active)return;
      target=$(s.target); mount();card.style.visibility='hidden';
      if(!target){error='Não foi possível mostrar este destaque. Tente novamente para continuar o guia.';}
      copy();
      const key=T.index+':'+s.id;
      if(target&&stepKey!==key){target.scrollIntoView({block:'center',inline:'center',behavior:'instant'});stepKey=key;}
      await nextFrame(); position();card.style.visibility='visible';focusStep();
    } finally {preparing=false;}
  }
  async function waitForAction(s) {
    const until=Date.now()+3500;
    do {
      const done=s.resultPage?page()===s.resultPage:s.resultClosed?!$('#editor[open]'):s.result?!!$(s.result):true;
      if(done)return true;
      await new Promise(resolve=>setTimeout(resolve,40));
    }while(Date.now()<until);
    return false;
  }
  async function move(action, alreadyBusy=false) {
    if(!T.active||(T.busy&&!alreadyBusy))return;
    T.busy=true;
    // Finish positioning the current balloon before processing a fast next click.
    while(preparing&&T.active)await nextFrame();
    if(!T.active)return;
    error='';copy();
    try {
      if(T.replay){
        if(action==='finish'){stop();W.notify('Tour revisto. Seu planejamento está pronto para continuar.');return;}
        T.index=clamp(T.index+(action==='back'?-1:1),0,route.length-1);
      }else{
        const result=await W.api('tour','PATCH',{version:D.VERSION,index:T.index,action});
        W.user=result.user;W.user.tour=result.progress;W.refreshProfile();
        if(result.progress.complete){stop();location.hash='inicio';W.notify('Tour concluído! Seu espaço está liberado. Você pode rever o guia em Primeiros passos.');return;}
        T.index=result.progress.index;
      }
    }catch(e){error=e.message;}
    finally{T.busy=false;if(T.active)await show();}
  }
  function stop(){
    T.active=false;T.busy=false;target=null;stepKey='';
    if(root?.matches(':popover-open'))root.hidePopover();root?.remove();
    if($('#editor[open] #service-form'))W.tourUI.close();
    document.body.classList.remove('tour-active');
    previousFocus?.isConnected&&previousFocus.focus({preventScroll:true});
    window.dispatchEvent(new Event('workspace:render'));
  }
  T.start=async(replay=false)=>{
    if(T.active)return;
    previousFocus=document.activeElement;route=D.steps(W.user.role);T.replay=replay;T.index=replay?0:D.progress(W.user).index;
    T.active=true;error='';stepKey='';document.body.classList.add('tour-active');
    await show();
  };
  async function boot(){
    try {
      const result=await W.api('tour');W.user.tour=result.progress;T.loaded=true;W.refreshProfile();
      if(!result.progress.complete){if(T.active){T.index=result.progress.index;error='';await show();}else await T.start();}
      else {if(T.active)stop();else window.dispatchEvent(new Event('workspace:render'));}
    }catch(e){
      T.active=true;route=D.steps(W.user.role);error=e.message;mount();target=null;copy();position();card.style.visibility='visible';card.focus();
    }
  }
  T.hub=()=>{
    const progress=D.progress(W.user),count=D.steps(W.user.role).length;
    return `<div class="page-heading"><div><p class="eyebrow">APRENDA NA PRÁTICA</p><h1>Conheça seu espaço, por dentro.</h1><p class="subtext">Um tour guiado pelas telas que você usa todos os dias.</p></div></div><section class="tour-hub panel"><div class="tour-hub-copy"><span class="tour-hub-icon">${W.icon('compass')}</span><p class="eyebrow">${progress.complete?'VISITA CONCLUÍDA':'PRIMEIRA VISITA GUIADA'}</p><h2>Um clique de cada vez.<br>Clareza em cada etapa.</h2><p>O guia abre os módulos de verdade, destaca os controles e explica o que cada parte faz. Você acompanha os balões e clica nos elementos indicados para avançar.</p><button class="btn primary" data-tour-launch>${W.icon('compass')}${progress.complete?'Refazer tour guiado':'Continuar tour guiado'} →</button><small>${progress.complete?'Você pode fechar a revisão quando quiser.':'A primeira visita é obrigatória. Se sair, você retoma da etapa salva.'}</small></div><div class="tour-hub-outline"><p class="eyebrow">SEU PERCURSO</p>${['Visão geral do planejamento','Serviços e formulário de cadastro','Parâmetros de precificação','Agenda e visualizações','Pessoas, empresas'+(W.user.role==='admin'?' e acessos':''),'Tema, conta e sua rotina'].map((label,i)=>`<div><span>${String(i+1).padStart(2,'0')}</span>${W.esc(label)}</div>`).join('')}<p>${count} etapas · Sem criar registros durante o guia.</p></div></section>`;
  };
  document.addEventListener('click',e=>{
    const launch=e.target.closest('[data-tour-launch]');
    if(launch&&!T.active){e.preventDefault();T.start(D.progress(W.user).complete);return;}
    if(!T.active)return;
    const control=e.target.closest('[data-tour]');
    if(control&&root?.contains(control)){
      e.preventDefault();e.stopImmediatePropagation();if(T.busy||card.dataset.index!==String(T.index))return;
      const action=control.dataset.tour;
      if(action==='close'&&T.replay)return stop();
      if(action==='back')return void move('back');
      if(action==='next')return void move('advance');
      if(action==='finish')return void move('finish');
      if(action==='retry'){error='';stepKey='';return void(T.loaded?show():boot());}
      if(action==='logout'){T.busy=true;W.api('logout','POST',{}).then(()=>location.reload()).catch(e=>{T.busy=false;error=e.message;copy();position();});}
      return;
    }
    if(!T.busy&&current()?.click&&target?.matches(current().target)&&target.contains(e.target)){
      const s=current();T.busy=true;
      // Allow the real control's handler and default navigation to run first.
      setTimeout(async()=>{
        if(await waitForAction(s))await move('advance',true);
        else{T.busy=false;error='Não foi possível abrir este recurso. Clique novamente no destaque para continuar.';stepKey='';await show();}
      },0);
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();card?.classList.remove('tour-nudge');requestAnimationFrame(()=>card?.classList.add('tour-nudge'));
  },true);
  document.addEventListener('submit',e=>{if(T.active&&!root?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
  function focusables(){return [...(current()?.click&&target?[target]:[]),...root.querySelectorAll('button:not(:disabled)')].filter(el=>el.getClientRects().length);}
  document.addEventListener('keydown',e=>{
    if(!T.active)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(T.replay)stop();return;}
    if(e.key==='Tab'){
      e.preventDefault();const list=focusables();if(!list.length)return;
      let i=list.indexOf(document.activeElement);i=(i+(e.shiftKey?-1:1)+list.length)%list.length;list[i].focus({preventScroll:true});
    }
  },true);
  document.addEventListener('focusin',e=>{if(T.active&&!preparing&&root&&!root.contains(e.target)&&!(current()?.click&&target?.contains(e.target)))card.focus({preventScroll:true});},true);
  window.addEventListener('workspace:rendered',()=>{if(T.active&&!T.busy)void show();});
  window.addEventListener('resize',schedulePosition);
  window.addEventListener('scroll',schedulePosition,true);
  W.ready.then(boot);
})();
