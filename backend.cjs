const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Buffer } = require('node:buffer');
const { promisify } = require('node:util');
const Tour = require('./tour-steps.js');
require('./core.js');
const C = globalThis.AtelieCore, scrypt = promisify(crypto.scrypt);
const roles = ['admin', 'editor', 'viewer'];
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/brand.css': ['brand.css', 'text/css; charset=utf-8'],
  '/brand.svg': ['brand.svg', 'image/svg+xml'],
  '/core.js': ['core.js', 'text/javascript; charset=utf-8'],
  '/workspace.js': ['workspace.js', 'text/javascript; charset=utf-8'],
  '/tour-steps.js': ['tour-steps.js', 'text/javascript; charset=utf-8'],
  '/tour.js': ['tour.js', 'text/javascript; charset=utf-8'],
  '/tour.css': ['tour.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
};
function fail(status, message) { const e = new Error(message); e.status = status; throw e; }
function text(value, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, 'Preencha os campos corretamente.');
  return value.trim();
}
function username(value) {
  const v = text(value, 80, true).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._@-]{2,79}$/.test(v)) fail(400, 'Usuário: use de 3 a 80 letras sem acentos, números, ponto, @, hífen ou sublinhado.');
  return v;
}
async function hashPassword(password, bootstrap = false) {
  if (typeof password !== 'string' || (password.length < 10 && !(bootstrap && password === 'admin')) || password.length > 128) fail(400, 'A senha deve ter entre 10 e 128 caracteres.');
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}
async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = await scrypt(password, salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
function publicUser(u) { const { passwordHash, ...safe } = u; return safe; }
function createHandler(options = {}) {
  const dataFile = options.initialData === undefined ? options.dataFile || path.join(__dirname, '.data', 'workspace.json') : null;
  let db = options.initialData ?? (fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : { version: 1, users: [], people: [], state: C.fresh(), revision: 0 });
  const sessions = options.sessions || new Map(), attempts = options.attempts || new Map();
  let settingUp = false;
  const save = () => {
    if (options.save) return options.save(db);
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile + '.next', JSON.stringify(db, null, 2), { mode: 0o600 });
    fs.renameSync(dataFile + '.next', dataFile);
  };
  const send = (res, status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(value)); };
  const body = async req => {
    let size = 0; const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) fail(413, 'Arquivo muito grande. O limite é 5 MB.');
      chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { fail(400, 'Conteúdo JSON inválido.'); }
  };
  const startSession = (res, user) => {
    const token = crypto.randomBytes(32).toString('hex'), csrf = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { userId: user.id, csrf, expires: Date.now() + 12 * 3600 * 1000 });
    res.setHeader('Set-Cookie', `beatriz_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${options.secureCookies ? '; Secure' : ''}`);
    return { user: publicUser(user), csrf, environment: options.secureCookies ? 'cloudflare' : 'local' };
  };
  const invalidate = id => { for (const [token, session] of sessions) if (session.userId === id) sessions.delete(token); };
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    try {
      const port = req.socket.localPort;
      if (!options.originOf && ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) fail(403, 'Endereço não permitido.');
      const origin = options.originOf ? options.originOf(req) : `http://${req.headers.host}`;
      const route = new URL(req.url, origin).pathname;
      if (!route.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(req.method)) fail(405, 'Método não permitido.');
        const file = files[route];
        if (!file) fail(404, 'Arquivo não encontrado.');
        const data = fs.readFileSync(path.join(__dirname, file[0]));
        res.writeHead(200, { 'Content-Type': file[1], 'Content-Length': data.length });
        return res.end(req.method === 'HEAD' ? undefined : data);
      }
      if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) fail(405, 'Método não permitido.');
      const mutation = req.method !== 'GET';
      if (mutation) {
        if (req.headers.origin && req.headers.origin !== origin) fail(403, 'Origem não permitida.');
        if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'Envie application/json.');
      }
      const cookie = (req.headers.cookie || '').match(/(?:^|;\s*)beatriz_session=([a-f0-9]{64})(?:;|$)/);
      const session = cookie && sessions.get(cookie[1]);
      if (session && session.expires < Date.now()) sessions.delete(cookie[1]);
      const user = session && session.expires >= Date.now() && db.users.find(u => u.id === session.userId && u.active);
      if (route === '/api/session' && req.method === 'GET') return send(res, 200, { setup: db.users.length === 0, user: user ? publicUser(user) : null, csrf: user ? session.csrf : null, environment: options.secureCookies ? 'cloudflare' : 'local' });
      if ((route === '/api/setup' || (route === '/api/login' && db.users.length === 0)) && req.method === 'POST') {
        if (options.allowBootstrap === false) fail(503, 'A configuração inicial do servidor ainda não foi concluída.');
        if (db.users.length || settingUp) fail(409, 'A conta administradora já foi configurada. Entre com seu usuário.');
        settingUp = true;
        try {
          const b = await body(req), login = username(b.username);
          if (login !== 'admin' || b.password !== 'admin') fail(401, 'Usuário ou senha incorretos.');
          let initial; try { initial = b.initialState ? C.validate(b.initialState) : C.fresh(); } catch(e) { fail(400, e.message); }
          const passwordHash = await hashPassword(b.password, true);
          const admin = { id: crypto.randomUUID(), name: 'Administrador', username: login, email: '', role: 'admin', active: true, createdAt: new Date().toISOString(), onboardingStep: 0, onboardingComplete: false, passwordHash };
          db.users.push(admin); db.state = initial; db.revision++; save();
          return send(res, 201, startSession(res, admin));
        } finally { settingUp = false; }
      }
      if (route === '/api/login' && req.method === 'POST') {
        const b = await body(req), login = username(b.username);
        if (typeof b.password !== 'string' || b.password.length > 128) fail(400, 'Informe a senha.');
        const key = req.socket.remoteAddress, prior = attempts.get(key);
        const entry = prior && prior.until > Date.now() ? prior : { count: 0, until: Date.now() + 10 * 60000 };
        if (entry.count >= 15) fail(429, 'Muitas tentativas. Aguarde 10 minutos para tentar novamente.');
        entry.count++; attempts.set(key, entry);
        const account = db.users.find(u => u.username === login && u.active);
        if (!account || !(await checkPassword(b.password, account.passwordHash))) fail(401, 'Usuário ou senha incorretos.');
        attempts.delete(key); return send(res, 200, startSession(res, account));
      }
      if (!user) fail(401, 'Entre na sua conta para continuar.');
      if (mutation && req.headers['x-csrf-token'] !== session.csrf) fail(403, 'Sessão inválida. Atualize a página.');
      const adminOnly = () => { if (user.role !== 'admin') fail(403, 'Somente administradores podem gerenciar acessos.'); };
      const canEdit = () => { if (user.role === 'viewer') fail(403, 'Seu perfil permite apenas consulta.'); };
      if (route === '/api/logout' && req.method === 'POST') {
        sessions.delete(cookie[1]); res.setHeader('Set-Cookie', `beatriz_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${options.secureCookies ? '; Secure' : ''}`);
        return send(res, 200, { ok: true });
      }
      if (route === '/api/me' && req.method === 'PATCH') {
        const b = await body(req);
        if (Number.isInteger(b.onboardingStep) && b.onboardingStep >= 0 && b.onboardingStep <= 4) user.onboardingStep = b.onboardingStep;
        if (typeof b.onboardingComplete === 'boolean') user.onboardingComplete = b.onboardingComplete;
        save(); return send(res, 200, { user: publicUser(user) });
      }
      if (route === '/api/tour' && req.method === 'GET') return send(res, 200, { progress:Tour.progress(user) });
      if (route === '/api/tour' && req.method === 'PATCH') {
        const b = await body(req), current = Tour.progress(user), count = Tour.steps(user.role).length;
        if (b.version !== Tour.VERSION || b.index !== current.index) fail(409, 'O guia mudou em outra aba. Atualize a página para retomar a etapa salva.');
        if (!['advance','back','finish'].includes(b.action)) fail(400, 'Etapa do guia inválida.');
        if (current.complete) fail(409, 'Este tour já foi concluído. Você pode refazê-lo pelo menu Primeiros passos.');
        const next = {...current};
        if (b.action === 'finish') {
          if (current.index !== count - 1) fail(400, 'Percorra as etapas antes de concluir o guia.');
          next.complete = true;
          user.onboardingComplete = true;
        } else if (b.action === 'advance') {
          if (current.index === count - 1) fail(400, 'Conclua o guia nesta última etapa.');
          next.index++;
        } else next.index = Math.max(0, next.index - 1);
        user.tour = next; save();
        return send(res, 200, {user:publicUser(user), progress:next});
      }
      if (route === '/api/password' && req.method === 'POST') {
        const b = await body(req);
        if (typeof b.currentPassword !== 'string' || b.currentPassword.length > 128 || !(await checkPassword(b.currentPassword, user.passwordHash))) fail(400, 'A senha atual está incorreta.');
        user.passwordHash = await hashPassword(b.password); save(); invalidate(user.id);
        return send(res, 200, startSession(res, user));
      }
      if (route === '/api/state') {
        if (req.method === 'GET') return send(res, 200, { state: db.state, revision: db.revision });
        if (req.method === 'PUT') {
          canEdit(); const b = await body(req);
          if (b.revision !== db.revision) fail(409, 'O planejamento mudou em outra sessão. Exporte suas alterações antes de atualizar a página.');
          try { C.validate(b.state); } catch(e) { fail(400, e.message); }
          db.state = b.state; db.revision++; save(); return send(res, 200, { revision: db.revision });
        }
      }
      if (route === '/api/users' && req.method === 'GET') { adminOnly(); return send(res, 200, { users: db.users.map(publicUser) }); }
      if ((route === '/api/users' && req.method === 'POST') || (route.startsWith('/api/users/') && req.method === 'PATCH')) {
        adminOnly(); const b = await body(req), existing = req.method === 'PATCH' ? db.users.find(u => u.id === route.slice(11)) : null;
        if (req.method === 'PATCH' && !existing) fail(404, 'Usuário não encontrado.');
        const login = username(b.username), name = text(b.name, 120, true), email = text(b.email || '', 200);
        if (!roles.includes(b.role) || typeof b.active !== 'boolean') fail(400, 'Perfil ou situação inválidos.');
        if (existing?.id === user.id && (!b.active || b.role !== 'admin')) fail(400, 'Você não pode remover seu próprio acesso de administrador.');
        if (existing?.id === user.id && b.password) fail(400, 'Para alterar sua própria senha, use Minha conta e confirme a senha atual.');
        const passwordHash = b.password ? await hashPassword(b.password) : existing?.passwordHash;
        if (!passwordHash) fail(400, 'Defina uma senha para o novo acesso.');
        if (existing?.role === 'admin' && existing.active && (!b.active || b.role !== 'admin') && db.users.filter(u=>u.active && u.role==='admin' && u.id!==existing.id).length === 0) fail(400, 'Mantenha pelo menos um administrador ativo.');
        if (db.users.some(u => u.username === login && u.id !== existing?.id)) fail(409, 'Este nome de usuário já está em uso.');
        const value = { ...(existing || { id: crypto.randomUUID(), createdAt: new Date().toISOString(), onboardingStep: 0, onboardingComplete: false }), name, username: login, email, role: b.role, active: b.active, passwordHash };
        if (existing) Object.assign(existing, value); else db.users.push(value);
        save(); if (existing && existing.id !== user.id) invalidate(existing.id);
        return send(res, existing ? 200 : 201, { user: publicUser(value) });
      }
      if (route === '/api/people' && req.method === 'GET') return send(res, 200, { people: db.people });
      if ((route === '/api/people' && req.method === 'POST') || (route.startsWith('/api/people/') && ['PATCH','DELETE'].includes(req.method))) {
        canEdit(); const existing = route.startsWith('/api/people/') ? db.people.find(p => p.id === route.slice(12)) : null;
        if (req.method !== 'POST' && !existing) fail(404, 'Cadastro não encontrado.');
        if (req.method === 'DELETE') { db.people = db.people.filter(p => p.id !== existing.id); save(); return send(res, 200, { ok: true }); }
        const b = await body(req);
        if (!['Pessoa','Empresa','Parceiro'].includes(b.type)) fail(400, 'Tipo de cadastro inválido.');
        const value = { id: existing?.id || crypto.randomUUID(), name: text(b.name, 120, true), type: b.type, email: text(b.email || '', 200), phone: text(b.phone || '', 40), organization: text(b.organization || '', 120) };
        if (existing) Object.assign(existing, value); else db.people.push(value);
        save(); return send(res, existing ? 200 : 201, { person: value });
      }
      fail(404, 'Operação não encontrada.');
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'Não foi possível salvar. Verifique a conexão com o servidor.' : e.message });
      else res.end();
    }
  };
}
function createApp(options) { return http.createServer(createHandler(options)); }
module.exports = { createApp, createHandler };
