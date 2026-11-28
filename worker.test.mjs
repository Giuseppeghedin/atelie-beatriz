import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {scryptSync} from 'node:crypto';
import worker,{BeatrizWorkspace} from './worker.mjs';

function sqliteContext(){
  const db=new DatabaseSync(':memory:');
  return {db,storage:{sql:{exec(query,...values){
    const statement=db.prepare(query);
    const rows=/^\s*(SELECT|WITH|PRAGMA)\b/i.test(query)?statement.all(...values):(statement.run(...values),[]);
    return {toArray:()=>rows};
  }}}};
}
const account=(id,role)=>{
  const salt='0123456789abcdef0123456789abcdef';
  return {id,name:id,username:id,email:'',role,active:true,onboardingComplete:false,passwordHash:salt+':'+scryptSync('worker-test-2026',salt,64).toString('hex')};
};
const initial=()=>({version:1,revision:0,users:[account('admin','admin'),account('consulta','viewer')],people:[],state:globalThis.AtelieCore.fresh()});
function client(){return {cookie:'',csrf:''};}
async function request(object,c,route,method='GET',value,extra={}){
  const req=new Request('https://atelie-beatriz.beatriz-espindola.workers.dev/api/'+route,{method,headers:{Cookie:c.cookie,'X-CSRF-Token':c.csrf,'CF-Connecting-IP':'192.0.2.1',...(value?{'Content-Type':'application/json'}:{}),...extra},body:value?JSON.stringify(value):undefined});
  const res=await object.fetch(req),data=await res.json(),cookie=res.headers.get('set-cookie');
  if(cookie)c.cookie=cookie.split(';')[0];if(data.csrf)c.csrf=data.csrf;
  return {status:res.status,data,cookie};
}

test('Worker persiste contas, sessões e planejamento no SQLite',async t=>{
  const ctx=sqliteContext(),env={BOOTSTRAP_DATA:JSON.stringify(initial())};
  let object=new BeatrizWorkspace(ctx,env);const admin=client(),viewer=client();
  try{
    await t.test('Sem login não lê dados e cookies de produção usam HTTPS',async()=>{
      assert.equal((await request(object,client(),'state')).status,401);
      const login=await request(object,admin,'login','POST',{username:'admin',password:'worker-test-2026'});
      assert.equal(login.status,200);assert.match(login.cookie,/; Secure/);assert.match(login.cookie,/HttpOnly/);
      assert.equal(login.data.user.passwordHash,undefined);
      assert.equal(login.data.environment,'cloudflare');
    });
    await t.test('Recriar o objeto mantém a sessão e não redefine a senha',async()=>{
      object=new BeatrizWorkspace(ctx,{BOOTSTRAP_DATA:'invalid replacement must never overwrite an initialized database'});
      assert.equal((await request(object,admin,'state')).status,200);
      assert.equal((await request(object,client(),'login','POST',{username:'admin',password:'admin'})).status,401);
      assert.equal((await request(object,admin,'state','PUT',{revision:0,state:initial().state},{Origin:'https://evil.example'})).status,403);
    });
    await t.test('Escritas simultâneas detectam conflito e persistem somente a versão aceita',async()=>{
      const state=initial().state;
      const results=await Promise.all([request(object,admin,'state','PUT',{revision:0,state}),request(object,admin,'state','PUT',{revision:0,state})]);
      assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
      object=new BeatrizWorkspace(ctx,env);
      assert.equal((await request(object,admin,'state')).data.revision,1);
    });
    await t.test('Permissões e guia continuam protegidos no Worker',async()=>{
      await request(object,viewer,'login','POST',{username:'consulta',password:'worker-test-2026'});
      assert.equal((await request(object,viewer,'users')).status,403);
      assert.equal((await request(object,viewer,'people','POST',{name:'Não salvar',type:'Pessoa'})).status,403);
      assert.equal((await request(object,viewer,'tour','PATCH',{version:1,index:0,action:'finish'})).status,400);
      assert.equal((await request(object,viewer,'tour','PATCH',{version:1,index:0,action:'advance'})).status,200);
      object=new BeatrizWorkspace(ctx,env);assert.equal((await request(object,viewer,'tour')).data.progress.index,1);
    });
    await t.test('Troca de senha revoga sessões e dura após reinicializar',async()=>{
      const old={...admin};
      assert.equal((await request(object,admin,'password','POST',{currentPassword:'worker-test-2026',password:'worker-nova-senha-2026'})).status,200);
      object=new BeatrizWorkspace(ctx,env);
      assert.equal((await request(object,old,'state')).status,401);
      assert.equal((await request(object,client(),'login','POST',{username:'admin',password:'worker-test-2026'})).status,401);
      assert.equal((await request(object,admin,'login','POST',{username:'admin',password:'worker-nova-senha-2026'})).status,200);
    });
  }finally{ctx.db.close();}
});

test('Worker sem configuração privada não permite apropriação por admin/admin',async()=>{
  const ctx=sqliteContext();try{
    const object=new BeatrizWorkspace(ctx,{});
    assert.equal((await request(object,client(),'login','POST',{username:'admin',password:'admin'})).status,503);
    assert.equal(ctx.db.prepare("SELECT value FROM workspace_kv WHERE key='database'").get(),undefined);
  }finally{ctx.db.close();}
});

test('Assets recebem segurança e APIs são encaminhadas somente ao objeto da aplicação',async()=>{
  let forwarded=false;
  const env={ASSETS:{fetch:async()=>new Response('public asset')},WORKSPACE:{idFromName:name=>name,get:id=>({fetch:async()=>{assert.equal(id,'principal');forwarded=true;return Response.json({ok:true});}})}};
  const html=await worker.fetch(new Request('https://example.test/'),env);
  assert.match(html.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
  assert.equal(html.headers.get('Cache-Control'),'no-store');
  await worker.fetch(new Request('https://example.test/api/session'),env);assert.equal(forwarded,true);
});
