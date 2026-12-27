const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

const app = express();

app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(cors());
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

const keys = new Map();
const versos = [
  { id: 1, verso: 'El viento pasa y deja su nombre en la arena.', autor: 'Anonimo' },
  { id: 2, verso: 'La luna guarda lo que el dia no se atreve a decir.', autor: 'Anonimo' },
  { id: 3, verso: 'Entre el silencio y tu nombre, nace un verso.', autor: 'Anonimo' }
];

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function auth(req, res, next) {
  const apiKey = req.header('x-api-key') || req.header('Authorization')?.replace('Bearer ', '');
  if (!apiKey) return res.status(401).json({ error: 'Falta x-api-key' });

  const record = keys.get(hashKey(apiKey));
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
<style>
    * { margin:0; padding:0; box-sizing:border-box; font-family: Georgia, serif; }
  body { background:#0f0e17; color:#fffffe; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; }
  .card { max-width:640px; width:100%; text-align:center; }
  .badge { display:inline-block; border:1px solid #a7a9be; color:#a7a9be; padding:6px 14px; border-radius:999px; font-size:13px; letter-spacing:2px; margin-bottom:24px; }
  h1 { font-size:56px; font-weight:normal; margin-bottom:16px; }
  h1 span { color:#ff8906; }
  p { color:#a7a9be; font-size:18px; line-height:1.6; margin-bottom:32px; font-style:italic; }
  .buttons { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }
  a { text-decoration:none; padding:14px 28px; border-radius:12px; font-size:16px; }
  .primary { background:#ff8906; color:#0f0e17; font-weight:bold; }
  .secondary { border:1px solid #a7a9be; color:#fffffe; }
  .status { margin-top:40px; color:#2cb67d; font-size:14px; }
</style>
</head>
<body>
  <div class="card">
    <div class="badge">API v1.0.0</div>
    <h1>verso<span>-api</span></h1>
    <p>"El viento pasa y deja su nombre en la arena."</p>
    <div class="buttons">
      <a class="primary" href="/docs">Ver documentacion</a>
      <a class="secondary" href="/health">Estado de la API</a>
    </div>
    <div class="status">&#9679; Servicio en linea</div>
  </div>
</body>
</html>
  `);
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', api: 'verso-api', version: '1.0.0' });
});

app.get('/docs', (req, res) => {
  res.json({
    api: 'verso-api',
    autenticacion: 'Header x-api-key: verso_live_...',
    endpoints: [
      'GET /health',
      'POST /v1/keys',
      'GET /v1/versos',
      'GET /v1/versos/random',
      'POST /v1/versos'
    ]
  });
});

app.post('/v1/keys', (req, res) => {
  const { name = 'mi-app', scopes = ['read'] } = req.body || {};
  const apiKey = 'verso_live_' + crypto.randomBytes(24).toString('hex');

  keys.set(hashKey(apiKey), {
    id: crypto.randomUUID(),
    name,
    scopes,
    active: true,
    createdAt: new Date().toISOString()
  });

  res.status(201).json({
    message: 'Guarda esta key, no se mostrara de nuevo',
    apiKey,
    name,
    scopes
  });
});

app.get('/v1/versos', auth, (req, res) => {
  res.json({ data: versos });
});

app.get('/v1/versos/random', auth, (req, res) => {
  const verso = versos[Math.floor(Math.random() * versos.length)];
  res.json(verso);
});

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