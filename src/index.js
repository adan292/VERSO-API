const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

const keys = new Map();
const users = new Map();
const sessions = new Map();
const versos = [
  { id: 1, verso: 'Verso de ejemplo 1', autor: 'Anonimo' },
  { id: 2, verso: 'Verso de ejemplo 2', autor: 'Anonimo' }
];

function hash(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function auth(req, res, next) {
  const apiKey = req.header('x-api-key') || req.header('Authorization')?.replace('Bearer ', '');
  if (!apiKey) return res.status(401).json({ error: 'Falta x-api-key' });
  const record = keys.get(hash(apiKey));
  if (!record || !record.active) return res.status(403).json({ error: 'API Key invalida o revocada' });
  req.key = record;
  next();
}

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>verso-api</title>
<link rel="icon" href="data:image/svg+xml,[STRIPPED]">
<style>
    * { margin:0; padding:0; box-sizing:border-box; font-family: Arial, sans-serif; }
  body { background:#12071f; color:#fff; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; overflow:hidden; }
  #nieve { position:fixed; inset:0; pointer-events:none; z-index:1; }
  .card { max-width:420px; width:100%; text-align:center; position:relative; z-index:2; background:rgba(139,92,246,0.08); border:1px solid rgba(139,92,246,0.35); border-radius:24px; padding:36px 28px; }
  .logo { width:84px; height:84px; margin:0 auto 18px; border:2px solid #8b5cf6; border-radius:22px; display:flex; align-items:center; justify-content:center; font-size:42px; background:rgba(139,92,246,0.12); }
  h1 { font-size:42px; margin-bottom:8px; }
  h1 span { color:#a78bfa; }
  .sub { color:#c4b5fd; margin-bottom:26px; font-size:15px; }
  input { width:100%; padding:14px; margin-bottom:12px; border-radius:12px; border:1px solid #4c1d95; background:#1e0a38; color:#fff; font-size:16px; }
  button { width:100%; padding:14px; border:none; border-radius:12px; font-size:16px; cursor:pointer; margin-bottom:12px; }
  .primary { background:#8b5cf6; color:#fff; font-weight:bold; }
  .oauth { background:#fff; color:#111; }
  .github { background:#111; color:#fff; border:1px solid #4c1d95; }
  .divider { color:#a78bfa; margin:16px 0; font-size:14px; }
  .toggle { color:#c4b5fd; font-size:14px; cursor:pointer; margin-top:8px; }
  .toggle b { color:#a78bfa; }
  #msg { margin-top:16px; font-size:14px; color:#c4b5fd; word-break:break-all; }
  .status { margin-top:24px; color:#2cb67d; font-size:14px; }
</style>
</head>
<body>
  <canvas id="nieve"></canvas>
  <div class="card">
    <div class="logo">&#10052;&#65039;</div>
    <h1>verso<span>-api</span></h1>
    <div class="sub" id="titulo">Crea tu cuenta para acceder</div>

    <input id="email" type="email" placeholder="Correo electronico">
    <input id="password" type="password" placeholder="Contrasena">
    <button class="primary" id="btn" onclick="enviar()">Crear cuenta</button>

    <div class="divider">o continua con</div>
    <button class="oauth" onclick="location.href='/auth/google'">Continuar con Google</button>
    <button class="github" onclick="location.href='/auth/github'">Continuar con GitHub</button>

    <div class="toggle" onclick="cambiar()">Ya tienes cuenta? <b>Inicia sesion</b></div>
    <div id="msg"></div>
    <div class="status">&#9679; Servicio en linea</div>
  </div>
<script>
  let modo = 'registro';
  function cambiar() {
    modo = modo === 'registro' ? 'login' : 'registro';
    document.getElementById('titulo').textContent = modo === 'registro' ? 'Crea tu cuenta para acceder' : 'Inicia sesion para acceder';
    document.getElementById('btn').textContent = modo === 'registro' ? 'Crear cuenta' : 'Iniciar sesion';
  }
  async function enviar() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const ruta = modo === 'registro' ? '/auth/register' : '/auth/login';
    const r = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await r.json();
    document.getElementById('msg').textContent = data.error || ('Acceso correcto. Tu API Key: ' + data.apiKey);
    if (data.apiKey) localStorage.setItem('verso_api_key', data.apiKey);
  }

  const canvas = document.getElementById('nieve');
  const ctx = canvas.getContext('2d');
  let copos = [];
  function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 140; i++) copos.push({ x:Math.random()*canvas.width, y:Math.random()*canvas.height, r:Math.random()*3+1, v:Math.random()*1.2+0.4, b:Math.random()*2, a:Math.random()*6.28 });
  function nevar() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    copos.forEach(c => {
      ctx.moveTo(c.x,c.y); ctx.arc(c.x,c.y,c.r,0,6.28);
      c.y += c.v; c.a += 0.01; c.x += Math.sin(c.a)*c.b*0.4;
      if (c.y > canvas.height) { c.y = -5; c.x = Math.random()*canvas.width; }
    });
    ctx.fill(); requestAnimationFrame(nevar);
  }
  nevar();
</script>
</body>
</html>
  `);
});

app.post('/auth/register', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password || password.length < 6) return res.status(400).json({ error: 'Correo valido y contrasena de minimo 6 caracteres' });
  if (users.has(email)) return res.status(409).json({ error: 'Ese correo ya tiene cuenta, inicia sesion' });

  const apiKey = 'verso_live_' + crypto.randomBytes(24).toString('hex');
  users.set(email, { email, passwordHash: hash(password), apiKeyHash: hash(apiKey) });
  keys.set(hash(apiKey), { email, active: true, scopes: ['read'] });
  res.status(201).json({ message: 'Cuenta creada', email, apiKey });
});

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.get(email);
  if (!user || user.passwordHash !== hash(password || '')) return res.status(401).json({ error: 'Correo o contrasena incorrectos' });

  const apiKey = 'verso_live_' + crypto.randomBytes(24).toString('hex');
  keys.set(hash(apiKey), { email, active: true, scopes: ['read'] });
  res.json({ message: 'Sesion iniciada', email, apiKey });
});

app.get('/auth/google', (req, res) => {
  res.status(501).json({ error: 'Falta conectar Google OAuth: GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Render' });
});

app.get('/auth/github', (req, res) => {
  res.status(501).json({ error: 'Falta conectar GitHub OAuth: GITHUB_CLIENT_ID y GITHUB_CLIENT_SECRET en Render' });
});

app.get('/health', (req, res) => res.json({ status: 'ok', api: 'verso-api', version: '1.0.0' }));

app.get('/docs', (req, res) => {
  res.json({
    api: 'verso-api',
    autenticacion: 'Primero crea cuenta en / y usa tu x-api-key',
    endpoints: ['POST /auth/register', 'POST /auth/login', 'GET /auth/google', 'GET /auth/github', 'GET /v1/versos', 'GET /v1/versos/random', 'POST /v1/versos']
  });
});

app.get('/v1/versos', auth, (req, res) => res.json({ data: versos }));
app.get('/v1/versos/random', auth, (req, res) => res.json(versos[Math.floor(Math.random() * versos.length)]));

app.post('/v1/versos', auth, (req, res) => {
  const { verso, autor = 'Anonimo' } = req.body || {};
  if (!verso) return res.status(400).json({ error: 'Falta el campo verso' });
  const nuevo = { id: versos.length + 1, verso, autor };
  versos.push(nuevo);
  res.status(201).json(nuevo);
});

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('verso-api en puerto ' + PORT));