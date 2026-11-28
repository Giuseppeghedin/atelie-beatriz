const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { createApp } = require('./backend.cjs');
const C = globalThis.AtelieCore;

test('Contas, permissões, contatos, planejamento e persistência', async t => {
  const dataFile = path.join(__dirname, '.test-data', `api-${Date.now()}.json`);
  let server = createApp({dataFile}); server.listen(0,'127.0.0.1'); await once(server,'listening');
  let base = `http://127.0.0.1:${server.address().port}`;
  const client = () => ({cookie:'',csrf:''});
  const admin=client(),editor=client(),viewer=client(),anonymous=client();
  const request = async (c,route,method='GET',value,headers={}) => {
    const res=await fetch(base+'/api/'+route,{method,headers:{Cookie:c.cookie,...(c.csrf?{'X-CSRF-Token':c.csrf}:{}),...(value===undefined?{}:{'Content-Type':'application/json'}),...headers},body:value===undefined?undefined:JSON.stringify(value)});
    if(res.headers.get('set-cookie')) c.cookie=res.headers.get('set-cookie').split(';')[0];
    const data=await res.json(); if(data.csrf)c.csrf=data.csrf;
    return {status:res.status,data};
  };
  const user = (name,role) => ({name,username:name.toLowerCase(),role,active:true,email:'',password:'teste-local-12345'});
  try {
    await t.test('Dados exigem autenticação e criação inicial é única',async()=>{
      assert.equal((await request(anonymous,'state')).status,401);
      assert.equal((await request(anonymous,'session')).data.setup,true);
      assert.equal((await request(anonymous,'login','POST',{username:'admin',password:'outra-senha'})).status,401);
      assert.equal((await request(anonymous,'session')).data.setup,true);
      const initial=C.fresh();initial.services[0].name='Serviço anterior preservado';
      const setup=await request(admin,'login','POST',{username:'admin',password:'admin',initialState:initial});
      assert.equal(setup.status,201);assert.equal(setup.data.user.role,'admin');assert.equal(setup.data.user.passwordHash,undefined);
      assert.equal((await request(admin,'password','POST',{currentPassword:'admin',password:'teste-local-12345'})).status,200);
      assert.equal((await request(anonymous,'login','POST',{username:'admin',password:'admin'})).status,401);
      assert.equal((await request(anonymous,'setup','POST',{})).status,409);
      assert.equal((await request(admin,'state')).data.state.services[0].name,'Serviço anterior preservado');
      assert.equal((await fetch(base+'/.data/workspace.json')).status,404);
      assert.equal((await fetch(base+'/backups/antes-identidade-e-acessos/app.js')).status,404);
    });
    let editorId,viewerId;
    await t.test('Acessos únicos, perfis e proteção da própria conta',async()=>{
      editorId=(await request(admin,'users','POST',user('Editor','editor'))).data.user.id;
      viewerId=(await request(admin,'users','POST',user('Viewer','viewer'))).data.user.id;
      assert.ok(editorId);assert.ok(viewerId);
      assert.equal((await request(admin,'users','POST',user('Editor','editor'))).status,409);
      assert.equal((await request(admin,'users','POST',{...user('Fraco','viewer'),password:'123'})).status,400);
      const current=(await request(admin,'users')).data.users.find(u=>u.role==='admin');
      assert.equal((await request(admin,'users/'+current.id,'PATCH',{...current,role:'viewer'})).status,400);
      assert.equal((await request(admin,'users/'+current.id,'PATCH',{...current,password:'troca-sem-confirmacao'})).status,400);
      assert.equal((await request(editor,'login','POST',{username:'editor',password:'incorreta'})).status,401);
      assert.equal((await request(editor,'login','POST',{username:'editor',password:'teste-local-12345'})).status,200);
      assert.equal((await request(viewer,'login','POST',{username:'viewer',password:'teste-local-12345'})).status,200);
      assert.equal((await request(editor,'users')).status,403);
      assert.equal((await request(viewer,'users','POST',user('Intruso','admin'))).status,403);
    });
    await t.test('Contatos têm CRUD com permissão de edição',async()=>{
      const p={name:'Empresa de demonstração',type:'Empresa',email:'contato@example.test',phone:'',organization:'Demonstração'};
      assert.equal((await request(viewer,'people','POST',p)).status,403);
      const created=await request(editor,'people','POST',p);assert.equal(created.status,201);
      const id=created.data.person.id;
      assert.equal((await request(editor,'people/'+id,'PATCH',{...p,name:'Empresa atualizada'})).status,200);
      assert.equal((await request(viewer,'people')).data.people[0].name,'Empresa atualizada');
      assert.equal((await request(viewer,'people/'+id,'DELETE',{})).status,403);
      assert.equal((await request(editor,'people/'+id,'DELETE',{})).status,200);
    });
    await t.test('CSRF, origem e alterações concorrentes são protegidos',async()=>{
      let result=await request(editor,'state');const b=result.data;
      assert.equal((await request(viewer,'state','PUT',b)).status,403);
      assert.equal((await request(editor,'state','PUT',b,{'X-CSRF-Token':'falso'})).status,403);
      assert.equal((await request(editor,'state','PUT',b,{Origin:'https://outro.example'})).status,403);
      b.state.settings.hourly=150;
      result=await request(editor,'state','PUT',b);assert.equal(result.status,200);
      assert.equal((await request(editor,'state','PUT',b)).status,409);
      assert.equal((await request(editor,'state','PUT',{revision:result.data.revision,state:{version:0}})).status,400);
      assert.equal((await request(viewer,'state')).data.state.settings.hourly,150);
    });
    await t.test('Guia, senha, revogação e sessões',async()=>{
      assert.equal((await request(viewer,'me','PATCH',{onboardingStep:4,onboardingComplete:true})).data.user.onboardingComplete,true);
      assert.equal((await request(editor,'password','POST',{currentPassword:'errada',password:'outra-senha-123'})).status,400);
      const old={...editor};
      assert.equal((await request(editor,'password','POST',{currentPassword:'teste-local-12345',password:'outra-senha-123'})).status,200);
      assert.equal((await request(old,'state')).status,401);
      assert.equal((await request(admin,'users/'+viewerId,'PATCH',{...user('Viewer','viewer'),active:false})).status,200);
      assert.equal((await request(viewer,'state')).status,401);
      assert.equal((await request(viewer,'login','POST',{username:'viewer',password:'teste-local-12345'})).status,401);
      assert.equal((await request(editor,'logout','POST',{})).status,200);
      assert.equal((await request(editor,'state')).status,401);
      const raw=fs.readFileSync(dataFile,'utf8');assert.equal(raw.includes('teste-local-12345'),false);assert.equal(raw.includes('outra-senha-123'),false);
    });
    await t.test('Reinício preserva os registros e exige novo login',async()=>{
      await new Promise(resolve=>server.close(resolve));server=createApp({dataFile});server.listen(0,'127.0.0.1');await once(server,'listening');
      base=`http://127.0.0.1:${server.address().port}`;
      assert.equal((await request(admin,'state')).status,401);
      assert.equal((await request(anonymous,'login','POST',{username:'admin',password:'admin'})).status,401);
      assert.equal((await request(admin,'login','POST',{username:'admin',password:'teste-local-12345'})).status,200);
      assert.equal((await request(admin,'state')).data.state.settings.hourly,150);
    });
  } finally {
    await new Promise(resolve=>server.close(resolve));
    // Only this test's explicitly named files are removed, all inside the project.
    if(fs.existsSync(dataFile))fs.unlinkSync(dataFile);
    if(fs.existsSync(dataFile+'.next'))fs.unlinkSync(dataFile+'.next');
  }
});
