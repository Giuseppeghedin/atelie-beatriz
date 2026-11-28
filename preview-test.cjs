/* Disposable UI fixture. Never uses the real workspace data. */
const path=require('node:path');
const {createApp}=require('./backend.cjs');
const server=createApp({dataFile:path.join(__dirname,'.test-data','browser-preview.json')});
server.listen(4174,'127.0.0.1',async()=>{
  const session=await fetch('http://127.0.0.1:4174/api/session').then(r=>r.json());
  if(session.setup){
    const bootstrap=await fetch('http://127.0.0.1:4174/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin'})});
    const account=await bootstrap.json();
    if(!bootstrap.ok)throw Error(account.error);
    await fetch('http://127.0.0.1:4174/api/users',{method:'POST',headers:{'Content-Type':'application/json',Cookie:bootstrap.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':account.csrf},body:JSON.stringify({name:'Beatriz · Demonstração',username:'demo',password:'demonstracao-local-2026',role:'admin',active:true,email:''})});
  }
  console.log('Demonstração isolada: http://127.0.0.1:4174 · usuário demo');
});
