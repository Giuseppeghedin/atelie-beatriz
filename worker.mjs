import backend from './backend.cjs';
import './core.js';

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
const sqlRead = (sql,key) => sql.exec('SELECT value FROM workspace_kv WHERE key = ?',key).toArray()[0]?.value;
const sqlWrite = (sql,key,value) => sql.exec('INSERT INTO workspace_kv (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,value);

function jsonError(message,status=503) {
  return Response.json({error:message},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

// SQLite is authoritative; isolates and sessions may restart without losing users or data.
export class BeatrizWorkspace {
  constructor(ctx,env) {
    this.ctx=ctx;this.env=env;this.queue=Promise.resolve();
    const sql=ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS workspace_kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const saved=sqlRead(sql,'database');
    let db=saved?JSON.parse(saved):null;
    if(!db && env.BOOTSTRAP_DATA){
      db=JSON.parse(env.BOOTSTRAP_DATA);
      globalThis.AtelieCore.validate(db.state);
      if(db.version!==1||!Array.isArray(db.users)||!db.users.some(u=>u.active&&u.role==='admin')||!Array.isArray(db.people))throw Error('Configuração inicial inválida.');
      if(db.users.some(u=>typeof u.passwordHash!=='string'||!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(u.passwordHash)))throw Error('Credenciais iniciais inválidas.');
      sqlWrite(sql,'database',JSON.stringify(db));
    }
    // Never expose a public admin/admin initialization endpoint.
    if(!db)return;
    const runtime=JSON.parse(sqlRead(sql,'runtime')||'{"sessions":[],"attempts":[]}');
    this.sessions=new Map(runtime.sessions);this.attempts=new Map(runtime.attempts);
    this.handler=backend.createHandler({
      initialData:db,save:value=>sqlWrite(sql,'database',JSON.stringify(value)),
      sessions:this.sessions,attempts:this.attempts,secureCookies:true,allowBootstrap:false,
      originOf:req=>req.origin,
    });
  }
  fetch(request) {
    const operation=this.queue.then(()=>this.respond(request));
    this.queue=operation.catch(()=>{});
    return operation;
  }
  async respond(request) {
    if(!this.handler)return jsonError('Configuração inicial pendente. O administrador precisa concluir a publicação.');
    const url=new URL(request.url);
    const headers=Object.fromEntries(request.headers);headers.host=url.host;
    const req={
      method:request.method,url:url.pathname+url.search,origin:url.origin,headers,
      socket:{remoteAddress:request.headers.get('CF-Connecting-IP')||'local'},
      async *[Symbol.asyncIterator](){
        if(!request.body)return;
        const reader=request.body.getReader();
        try{for(;;){const {done,value}=await reader.read();if(done)break;yield value;}}
        finally{reader.releaseLock();}
      },
    };
    let status=200,payload=null,ended=false;
    const responseHeaders=new Headers();
    const res={
      headersSent:false,
      setHeader:(name,value)=>responseHeaders.set(name,value),
      writeHead(code,values={}){status=code;for(const [name,value] of Object.entries(values))responseHeaders.set(name,value);this.headersSent=true;},
      end(value){payload=value??null;ended=true;},
    };
    try{
      await this.handler(req,res);
      if(!ended)throw Error('Resposta não finalizada.');
      const now=Date.now();
      for(const [key,value] of this.sessions)if(value.expires<now)this.sessions.delete(key);
      for(const [key,value] of this.attempts)if(value.until<now)this.attempts.delete(key);
      const runtime=JSON.stringify({sessions:[...this.sessions],attempts:[...this.attempts]});
      if(runtime!==this.lastRuntime){sqlWrite(this.ctx.storage.sql,'runtime',runtime);this.lastRuntime=runtime;}
      return new Response(payload,{status,headers:responseHeaders});
    }catch(error){
      console.error('Workspace request failed:',error.message);
      return jsonError('Não foi possível concluir esta operação. Tente novamente.',500);
    }
  }
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname.startsWith('/api/')){
      if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))return jsonError('Use a conexão segura HTTPS.',400);
      const id=env.WORKSPACE.idFromName('principal');
      return env.WORKSPACE.get(id).fetch(request);
    }
    const response=await env.ASSETS.fetch(request);
    const headers=new Headers(response.headers);
    headers.set('Cache-Control','no-store');headers.set('Content-Security-Policy',CSP);
    headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','same-origin');
    if(url.protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000');
    return new Response(response.body,{status:response.status,headers});
  },
};
