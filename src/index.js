const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

// Base de datos temporal en memoria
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

// Rutas publicas
app.get('/', (req, res) => {
  res.json({ api: 'verso-api', version: '1.0.0', docs: '/docs', health: '/health' });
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

// Crear API Key personalizada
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

// Rutas protegidas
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