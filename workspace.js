/* Accounts, contacts, guided introduction and theme for the local workspace. */
(() => {
  'use strict';
  const $ = (q, root = document) => root.querySelector(q);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    moon:'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',
    sun:'M12 3v1m0 16v1M3 12h1m16 0h1M5.6 5.6l.7.7m11.4 11.4.7.7m0-12.8-.7.7M6.3 17.7l-.7.7 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    compass:'m16 8-3 5-5 3 3-5 5-3M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    'log-out':'M9 4H4v16h5m5-12 4 4-4 4m-5-4h12',
    'chevron-right':'m9 5 7 7-7 7',
    lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
    plus:'M12 5v14M5 12h14',
    check:'m5 12 4 4L20 5',
    users:'M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2m1-13a3 3 0 0 1 0 6m4 7v-2a5 5 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.compass}"/></svg>`;
  const roleName = role => ({ admin:'Administrador', editor:'Editor', viewer:'Consulta' }[role]);
  const W = window.Workspace = { user:null, csrf:null, people:[], users:[], snapshot:null, pending:Promise.resolve(), saveError:null, icon, esc, roleName };
  function notify(message) {
    $('#toast').textContent = message; $('#toast').classList.add('visible');
    clearTimeout(W.toastTimer); W.toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 5000);
  }
  function rerender() { window.dispatchEvent(new Event('workspace:render')); }
  async function api(route, method = 'GET', value) {
    const response = await fetch('/api/' + route, {
      method, credentials:'same-origin',
      headers: { ...(value === undefined ? {} : {'Content-Type':'application/json'}), ...(W.csrf ? {'X-CSRF-Token':W.csrf} : {}) },
      body:value === undefined ? undefined : JSON.stringify(value),
    });
    const data = await response.json();
    if (!response.ok) { const error = new Error(data.error || 'Não foi possível concluir.'); error.status = response.status; throw error; }
    return data;
  }
  W.api = api;
  W.notify = notify;
  W.canEdit = () => W.user?.role !== 'viewer';
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('beatriz-theme', theme); } catch {}
    document.querySelectorAll('.theme-toggle').forEach(button => {
      button.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
      button.setAttribute('aria-label', theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');
      button.setAttribute('aria-pressed', String(theme === 'dark'));
    });
  }
  let theme; try { theme = localStorage.getItem('beatriz-theme'); } catch {}
  setTheme(theme === 'dark' || theme === 'light' ? theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function branding() { return `<div class="auth-brand"><img src="brand.svg" alt="Dois perfis humanos conectados"><span>Beatriz Espindola<small>PSICÓLOGA</small></span></div>`; }
  const input = (label, name, value = '', type = 'text', extra = '') => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  function authScreen(setup) {
    $('#auth-screen').innerHTML = `<div class="auth-story"><div class="paper-corner top"></div>${branding()}<div class="auth-story-copy"><p class="eyebrow">SEU ESPAÇO DE GESTÃO</p><h1>Mais clareza.<br> Mais espaço<br> <em>para cuidar.</em></h1><p>Conecte pessoas, organize seu tempo e dê forma às possibilidades do seu trabalho.</p><div class="auth-story-rule"></div><span>Planejamento com propósito, todos os dias.</span></div><div class="paper-corner bottom"></div></div><div class="auth-entry"><button class="icon-button auth-theme theme-toggle" data-work="theme" aria-label="Alternar tema"></button><div class="auth-form-wrap"><div class="auth-overline">BEATRIZ ESPINDOLA <span>/ GESTÃO</span></div><span class="auth-lock">${icon('lock')}</span><p class="eyebrow">BEM-VINDA DE VOLTA</p><h2>Bom ter você por aqui.</h2><p class="auth-description">Entre com seu usuário e senha para continuar o planejamento.</p><form id="auth-form">${input('Usuário','username',setup?'admin':'','text','required minlength="3" maxlength="80" autocomplete="username" placeholder="Ex.: beatriz" autocapitalize="none" spellcheck="false"')}<label class="field"><span>Senha</span><div class="password-input"><input name="password" type="password" required  maxlength="128" autocomplete="current-password" placeholder="Sua senha"><button type="button" data-work="show-password" aria-label="Mostrar senha">Mostrar</button></div></label><p id="auth-error" class="form-error" role="alert"></p><button class="btn primary auth-submit" type="submit">Entrar no meu espaço <span aria-hidden="true">→</span></button></form>${setup ? '<p class="auth-footnote">Primeiro acesso: usuário <strong>admin</strong> e senha <strong>admin</strong>. Depois, altere a senha em Minha conta.</p>' : '<p class="auth-footnote">Esqueceu a senha? Peça ao administrador para definir uma nova em Cadastros → Usuários.</p>'}</div><div class="auth-bottom">Seu planejamento, em um lugar só.<span>${W.environment==='cloudflare'?'Conexão segura':'Ambiente local'}</span></div></div>`;
    setTheme(document.documentElement.dataset.theme);
    $('#auth-form').addEventListener('submit', async e => {
      e.preventDefault(); const form = e.target, b = Object.fromEntries(new FormData(form)), button = $('button[type="submit"]', form);
      $('#auth-error').textContent = '';
      button.disabled = true; button.textContent = 'Entrando…';
      try {
        if (setup) {
          // Preserve the previous browser data without overwriting it.
          try { const raw = localStorage.getItem(AtelieCore.KEY); if (raw) b.initialState = AtelieCore.validate(JSON.parse(raw)); } catch {}
        }
        const session = await api('login', 'POST', b);
        await enter(session); resolveReady(W.snapshot);
      } catch (error) { $('#auth-error').textContent = error.message; }
      finally { button.disabled = false; button.innerHTML = 'Entrar no meu espaço →'; }
    });
  }
  async function enter(session) {
    W.user = session.user; W.csrf = session.csrf;
    W.environment=session.environment||W.environment||'local';
    const [snapshot, contacts, accounts] = await Promise.all([api('state'), api('people'), W.user.role === 'admin' ? api('users') : Promise.resolve({users:[]})]);
    W.snapshot = snapshot; W.people = contacts.people; W.users = accounts.users;
    document.body.classList.remove('auth-pending'); document.body.classList.toggle('readonly', !W.canEdit());
    $('#auth-screen').hidden = true;
    $('.local-pill').innerHTML=`<span></span>${W.environment==='cloudflare'?'Ambiente online':'Ambiente local'}`;
    $('#save-status').textContent=W.environment==='cloudflare'?'Salvamento na nuvem':'Salvamento no computador';
    updateProfile();
  }
  function updateProfile() {
    $('#profile-initials').textContent = W.user.name.split(/\s+/).slice(0,2).map(n => n[0]).join('').toUpperCase();
    $('#profile-name').innerHTML = `${esc(W.user.name)}<small>${roleName(W.user.role)}</small>`;
    $('#guide-dot').hidden = WorkspaceTourSteps.progress(W.user).complete;
  }
  W.refreshProfile = updateProfile;
  let resolveReady;
  W.ready = new Promise(resolve => { resolveReady = resolve; });
  (async () => {
    try {
      const session = await api('session');
      W.environment=session.environment||'local';
      if (session.user) { await enter(session); resolveReady(W.snapshot); }
      else authScreen(session.setup);
    } catch (e) {
      $('#auth-screen').innerHTML = `<div class="connection-error"><h1>Vamos reconectar seu espaço.</h1><p>${esc(e.message)}</p><p>Confira se o servidor local está em execução e atualize a página.</p><button class="btn primary" data-work="reload">Tentar novamente</button></div>`;
    }
  })();
  W.saveState = value => {
    if (!W.canEdit()) return;
    const snapshot = JSON.parse(JSON.stringify(value));
    W.saving = (W.saving || 0) + 1;
    $('#save-status').textContent = 'Salvando alterações…';
    W.pending = W.pending.then(async () => {
      if (W.saveError) throw W.saveError;
      const result = await api('state', 'PUT', {state:snapshot, revision:W.snapshot.revision});
      W.snapshot.revision = result.revision;
      W.snapshot.state = snapshot;
      if (W.saving === 1) $('#save-status').textContent = 'Todas as alterações salvas';
    }).catch(error => {
      W.saveError = error;
      $('#save-status').textContent = 'Alterações não salvas · exporte';
      notify(error.message); rerender();
    }).finally(() => { W.saving--; });
  };
  W.errorBanner = () => W.saveError ? `<div class="floating-warning" role="alert"><strong>Seu planejamento ainda não foi salvo.</strong> ${esc(W.saveError.message)} <button class="text-button" data-action="backup">Exportar minhas alterações</button></div>` : '';
  window.addEventListener('beforeunload', e => { if (W.saveError || W.saving) { e.preventDefault(); e.returnValue = ''; } });
  W.welcomeBanner = () => '';
  function heading(label,title,description,button='') { return `<div class="page-heading"><div><p class="eyebrow">${label}</p><h1>${title}</h1><p class="subtext">${description}</p></div>${button}</div>`; }
  let tab = 'people', query = '';
  W.setRegistryTab = value => { if(tab!==value){tab=value;query='';rerender();} }; 
  function registrations() {
    const admin = W.user.role === 'admin', users = tab === 'users' && admin;
    const list = (users ? W.users : W.people).filter(p => `${p.name} ${p.username || ''} ${p.organization || ''} ${p.email}`.toLowerCase().includes(query.toLowerCase()));
    const count = W.users.filter(u=>u.active).length;
    return heading('PESSOAS & CONEXÕES','Cada pessoa, no lugar certo.','Organize seus contatos e escolha quem pode participar do seu planejamento.', W.canEdit() ? `<button class="btn primary" data-work="${users ? 'new-user':'new-person'}">${icon('plus')}${users ? 'Novo usuário':'Novo cadastro'}</button>` : '') +
      `<div class="registration-summary"><div><span class="service-icon blue">${icon('users')}</span><span><strong>${W.people.length}</strong><small>Pessoas, empresas e parceiros</small></span></div>${admin ? `<div><span class="service-icon rose">${icon('lock')}</span><span><strong>${count}</strong><small>Acessos ativos no sistema</small></span></div>` : `<div class="role-note">Seu perfil: <strong>${roleName(W.user.role)}</strong></div>`}</div><div class="registry-toolbar"><div class="registry-tabs" role="tablist" aria-label="Tipo de cadastro"><button role="tab" aria-selected="${!users}" class="${!users?'active':''}" data-work="registry-tab" data-tab="people">Pessoas e empresas <span>${W.people.length}</span></button>${admin ? `<button role="tab" aria-selected="${users}" class="${users?'active':''}" data-work="registry-tab" data-tab="users">Usuários e acessos <span>${W.users.length}</span></button>` : ''}</div><input class="registry-search" id="registry-search" type="search" placeholder="Buscar por nome…" aria-label="Buscar cadastro" value="${esc(query)}"></div><section class="panel registry-panel" aria-label="Cadastros">${list.length ? `<div class="table-scroll"><table class="registry-table"><thead><tr><th>Nome</th><th>${users?'Usuário':'Contato'}</th><th>${users?'Perfil':'Tipo / vínculo'}</th>${users?'<th>Situação</th>':''}<th><span class="sr-only">Ações</span></th></tr></thead><tbody>${list.map(p => `<tr><td><div class="table-person"><span class="avatar">${esc(p.name.split(/\s+/).slice(0,2).map(s=>s[0]).join(''))}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.email || (users?'Sem e-mail informado':p.organization || 'Sem vínculo informado'))}</small></span></div></td><td>${esc(users?p.username:p.phone || '—')}</td><td><span class="badge ${users && p.role==='admin'?'rose':'blue'}">${esc(users?roleName(p.role):p.type)}</span>${!users&&p.organization?`<small class="table-secondary">${esc(p.organization)}</small>`:''}</td>${users?`<td><span class="status-dot ${p.active?'active':'inactive'}"></span>${p.active?'Ativo':'Inativo'}</td>`:''}<td>${W.canEdit()?`<button class="text-button" data-work="${users?'edit-user':'edit-person'}" data-id="${esc(p.id)}">Gerenciar →</button>`:'Consulta'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty registry-empty"><span class="empty-symbol">${icon('users')}</span><h3>${query?'Nenhum resultado encontrado':'Suas conexões começam aqui'}</h3><p>${query?'Tente outro nome na busca.':'Cadastre pessoas, empresas ou parceiros para organizar seus contatos.'}</p>${W.canEdit()&&!query?'<button class="btn soft" data-work="new-person">Criar primeiro cadastro</button>':''}</div>`}</section><div class="notice registry-note">${icon('lock')}<div><strong>${users?'Acesso na medida certa.':'Um contato não recebe acesso automaticamente.'}</strong><p>${users?'Administrador gerencia tudo e os acessos. Editor altera planejamento e contatos. Consulta visualiza as informações. Todas as contas acessam o mesmo espaço de trabalho.':'Pessoas e empresas são sua lista de contatos. Os acessos ao sistema são criados separadamente por um administrador na aba Usuários e acessos.'}</p></div></div>`;
  }
  function guide() { return WorkspaceTour.hub(); }
  W.render = page => page === 'cadastros' ? registrations() : page === 'primeiros-passos' ? guide() : null;
  function modal(title,description,content) {
    const d = $('#editor');
    if (d.open) d.close();
    d.innerHTML = `<div class="modal-head"><div><h2 id="dialog-title">${title}</h2><p>${description}</p></div><button class="icon-button" data-action="close" aria-label="Fechar">×</button></div>${content}`; d.showModal();
  }
  const actions = (save,extra='') => `<div class="modal-footer">${extra}<button class="btn" type="button" data-action="close">Cancelar</button><button class="btn primary" type="submit">${save}</button></div>`;
  function personEditor(id) {
    const p = W.people.find(p=>p.id===id) || {name:'',type:'Pessoa',email:'',phone:'',organization:''};
    modal(id?'Editar cadastro':'Uma nova conexão','Contatos para o seu dia a dia, sem criar um acesso ao sistema.',`<form id="person-form"><div class="modal-body"><div class="form-grid"><div class="full">${input('Nome / razão social','name',p.name,'text','required maxlength="120"')}</div><label class="field"><span>Tipo</span><select name="type">${['Pessoa','Empresa','Parceiro'].map(t=>`<option ${t===p.type?'selected':''}>${t}</option>`).join('')}</select></label>${input('Empresa / vínculo','organization',p.organization,'text','maxlength="120"')}${input('E-mail','email',p.email,'email','maxlength="200"')}${input('Telefone','phone',p.phone,'tel','maxlength="40"')}</div><p class="form-error" role="alert"></p></div>${actions('Salvar cadastro',id?'<button class="btn danger left" type="button" id="remove-person">Excluir cadastro</button>':'')}</form>`);
    $('#person-form').onsubmit = async e => { e.preventDefault(); await submit(e.target,async value=> { await api(id?`people/${id}`:'people',id?'PATCH':'POST',value); W.people = (await api('people')).people; },'Cadastro salvo.'); };
    if (id) $('#remove-person').onclick = () => {
      modal('Excluir este cadastro?',`O contato “${esc(p.name)}” será removido. Serviços, agenda e contas de acesso serão preservados.`,`<form id="delete-person"><div class="modal-body"><p>Você pode cadastrar esse contato novamente depois.</p><p class="form-error" role="alert"></p></div>${actions('Excluir cadastro')}</form>`);
      $('#delete-person').onsubmit = async e => { e.preventDefault(); await submit(e.target,async()=> { await api(`people/${id}`,'DELETE',{}); W.people = (await api('people')).people; },'Cadastro excluído.'); };
    };
  }
  function userEditor(id) {
    const p = W.users.find(p=>p.id===id) || {name:'',username:'',email:'',role:'editor',active:true};
    const self = p.id === W.user.id;
    modal(id?'Gerenciar acesso':'Um novo acesso','Escolha o que essa pessoa poderá fazer no seu espaço.',`<form id="user-form"><div class="modal-body"><div class="form-grid"><div class="full">${input('Nome completo','name',p.name,'text','required maxlength="120"')}</div>${input('Usuário','username',p.username,'text','required minlength="3" maxlength="80" autocomplete="off" autocapitalize="none"')}${input('E-mail (opcional)','email',p.email,'email','maxlength="200"')}<label class="field"><span>Perfil de acesso</span><select name="role" ${self?'disabled':''}>${['admin','editor','viewer'].map(r=>`<option value="${r}" ${r===p.role?'selected':''}>${roleName(r)}</option>`).join('')}</select></label><label class="field"><span>Situação</span><select name="active" ${self?'disabled':''}><option value="true" ${p.active?'selected':''}>Ativo</option><option value="false" ${!p.active?'selected':''}>Inativo</option></select></label><div class="full">${self?'<p class="modal-note">Para alterar sua própria senha, abra Minha conta.</p>':input(id?'Nova senha (em branco: manter atual)':'Senha inicial','password','','password',`${id?'':'required'} minlength="10" maxlength="128" autocomplete="new-password"`)}</div></div><div class="modal-note">Administrador: todos os recursos e acessos. Editor: planejamento e contatos. Consulta: apenas visualização. ${self?'Seu próprio acesso de administrador fica preservado.':''}</div><p class="form-error" role="alert"></p></div>${actions(id?'Salvar acesso':'Criar acesso')}</form>`);
    $('#user-form').onsubmit = async e => {
      e.preventDefault(); await submit(e.target,async value=> {
        value.active = self ? true : value.active === 'true'; if (self) value.role='admin';
        const result = await api(id?`users/${id}`:'users',id?'PATCH':'POST',value);
        if (self) { W.user = result.user; updateProfile(); }
        W.users = (await api('users')).users;
      },'Acesso salvo.');
    };
  }
  async function submit(form,operation,message) {
    const button = $('button[type="submit"]',form), error = $('.form-error',form);
    error.textContent=''; button.disabled=true;
    try { await operation(Object.fromEntries(new FormData(form))); $('#editor').close(); rerender(); notify(message); }
    catch(e) { error.textContent=e.message; }
    finally { button.disabled=false; }
  }
  function account() {
    modal('Minha conta',`${esc(W.user.name)} · ${roleName(W.user.role)}`,`<form id="password-form"><div class="modal-body"><p class="account-username">Usuário: <strong>${esc(W.user.username)}</strong></p><div class="account-backups"><button class="btn small" type="button" data-action="backup">Exportar planejamento</button><button class="btn small" type="button" data-action="import">Importar planejamento</button></div><h3>Alterar senha</h3>${input('Senha atual','currentPassword','','password','required maxlength="128" autocomplete="current-password"')}${input('Nova senha','password','','password','required minlength="10" maxlength="128" autocomplete="new-password"')}${input('Confirme a nova senha','confirmation','','password','required minlength="10" maxlength="128" autocomplete="new-password"')}<p class="form-error" role="alert"></p></div>${actions('Atualizar senha')}</form>`);
    $('#password-form').onsubmit = async e=> { e.preventDefault(); await submit(e.target,async value=> { if(value.password!==value.confirmation) throw Error('As novas senhas precisam ser iguais.'); const session=await api('password','POST',value); W.csrf=session.csrf; },'Senha atualizada. Outras sessões foram encerradas.'); };
  }
  document.addEventListener('input',e => { if(e.target.id==='registry-search') { const caret=e.target.selectionStart; query=e.target.value; rerender(); const el=$('#registry-search'); el.focus(); try { el.setSelectionRange(caret,caret); } catch {} } });
  document.addEventListener('click',async e => {
    const el = e.target.closest('[data-work]'); if(!el) return;
    const {work,id} = el.dataset;
    try {
      if(work==='theme') return setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
      if(work==='reload') return location.reload();
      if(work==='show-password') { const input=$('input',el.parentElement); input.type=input.type==='password'?'text':'password'; el.textContent=input.type==='password'?'Mostrar':'Ocultar'; el.setAttribute('aria-label',input.type==='password'?'Mostrar senha':'Ocultar senha'); return; }
      if(!W.user) return;
      if(work==='logout') { await W.pending; if(W.saveError) { notify('Exporte as alterações não salvas antes de sair.'); return; } await api('logout','POST',{}); location.reload(); return; }
      if(work==='account') return account();
      if(work==='registry-tab') { tab=el.dataset.tab; query=''; W.people=(await api('people')).people; if(W.user.role==='admin') W.users=(await api('users')).users; return rerender(); }
      if(['new-person','edit-person'].includes(work)) { if(W.canEdit()) personEditor(id); return; }
      if(['new-user','edit-user'].includes(work)) { if(W.user.role==='admin') userEditor(id); return; }
    } catch(error) { notify(error.message); }
  });
})();
