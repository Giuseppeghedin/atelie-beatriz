const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {once}=require('node:events');
const {createApp}=require('./backend.cjs');
const Tour=require('./tour-steps.js');

test('Tour sequencial, individual, persistente e adaptado ao perfil',async t=>{
  const dataFile=path.join(__dirname,'.test-data',`tour-${Date.now()}.json`);
  let server=createApp({dataFile});server.listen(0,'127.0.0.1');await once(server,'listening');
  let base=`http://127.0.0.1:${server.address().port}`;
  const admin={cookie:'',csrf:''},viewer={cookie:'',csrf:''};
  async function call(c,route,method='GET',value){
    const res=await fetch(base+'/api/'+route,{method,headers:{Cookie:c.cookie,'X-CSRF-Token':c.csrf,...(value?{'Content-Type':'application/json'}:{})},body:value?JSON.stringify(value):undefined});
    const data=await res.json();
    if(res.headers.get('set-cookie'))c.cookie=res.headers.get('set-cookie').split(';')[0];if(data.csrf)c.csrf=data.csrf;
    return {status:res.status,data};
  }
  const step=(index,action='advance')=>({version:Tour.VERSION,index,action});
  try{
    assert.equal((await call(admin,'tour')).status,401);
    await call(admin,'login','POST',{username:'admin',password:'admin'});
    await call(admin,'users','POST',{name:'Consulta de teste',username:'consulta',role:'viewer',active:true,email:'',password:'consulta-local-2026'});
    await call(viewer,'login','POST',{username:'consulta',password:'consulta-local-2026'});
    const planning=(await call(admin,'state')).data;
    await t.test('O guia antigo não conclui o tour novo e não é possível saltar etapas',async()=>{
      await call(viewer,'me','PATCH',{onboardingComplete:true,onboardingStep:4});
      assert.equal((await call(viewer,'tour')).data.progress.complete,false);
      assert.equal((await call(admin,'tour','PATCH',step(0,'finish'))).status,400);
      assert.equal((await call(admin,'tour','PATCH',step(5))).status,409);
      assert.equal((await call(admin,'tour','PATCH',{...step(0),version:999})).status,409);
      assert.equal((await call(admin,'tour','PATCH',step(0,'skip'))).status,400);
    });
    await t.test('Progresso é individual e permite voltar sem alterar dados',async()=>{
      assert.equal((await call(admin,'tour','PATCH',step(0))).data.progress.index,1);
      assert.equal((await call(admin,'tour','PATCH',step(1))).data.progress.index,2);
      assert.equal((await call(admin,'tour','PATCH',step(2,'back'))).data.progress.index,1);
      assert.equal((await call(viewer,'tour')).data.progress.index,0);
      assert.deepEqual((await call(admin,'state')).data,planning);
    });
    await t.test('Retoma a etapa após reiniciar e conclui somente a última',async()=>{
      await new Promise(resolve=>server.close(resolve));server=createApp({dataFile});server.listen(0,'127.0.0.1');await once(server,'listening');base=`http://127.0.0.1:${server.address().port}`;
      await call(admin,'login','POST',{username:'admin',password:'admin'});
      assert.equal((await call(admin,'tour')).data.progress.index,1);
      const count=Tour.steps('admin').length;
      for(let i=1;i<count-1;i++)assert.equal((await call(admin,'tour','PATCH',step(i))).data.progress.index,i+1);
      assert.equal((await call(admin,'tour','PATCH',step(count-1))).status,400);
      const finished=await call(admin,'tour','PATCH',step(count-1,'finish'));
      assert.equal(finished.data.progress.complete,true);
      await call(admin,'logout','POST',{});await call(admin,'login','POST',{username:'admin',password:'admin'});
      assert.equal((await call(admin,'tour')).data.progress.complete,true);
      assert.deepEqual((await call(admin,'state')).data,planning);
      assert.equal((await call(admin,'people')).data.people.length,0);
    });
    await t.test('Consulta não recebe ações de cadastro ou administração',async()=>{
      const readonly=Tour.steps('viewer'),editor=Tour.steps('editor');
      assert.equal(readonly.some(s=>s.dialog||s.id==='new-service'||s.id==='open-users'),false);
      assert.equal(editor.some(s=>s.id==='new-service'),true);
      assert.equal(editor.some(s=>s.id==='open-users'),false);
      await call(viewer,'login','POST',{username:'consulta',password:'consulta-local-2026'});
      const count=readonly.length;
      for(let i=0;i<count-1;i++)assert.equal((await call(viewer,'tour','PATCH',step(i))).status,200);
      assert.equal((await call(viewer,'tour','PATCH',step(count-1,'finish'))).data.progress.complete,true);
    });
  }finally{
    await new Promise(resolve=>server.close(resolve));
    if(fs.existsSync(dataFile))fs.unlinkSync(dataFile);if(fs.existsSync(dataFile+'.next'))fs.unlinkSync(dataFile+'.next');
  }
});
