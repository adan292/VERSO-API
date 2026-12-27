require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { auth, requireScope } = require('./middleware/auth');
const { generateApiKey, hashKey } = require('./utils/generateKey');

const app = express();
app.use(helmet()); // Headers seguros
app.use(cors({ origin: process.env.ALLOWED_ORIGIN }));
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 })); // 100 req / 15 min

app.get('/health', (req, res) => res.json({ status: 'ok', api: 'verso-api', version: '1.0.0' }));

// Crear key personalizada: POST /v1/keys { "userId": "123", "name": "mi-app", "scopes": ["read", "write"] }
app.post('/v1/keys', async (req, res) => {
  const { userId, name, scopes = ['read'] } = req.body;
  const apiKey = generateApiKey('live');
  
  // Guardas SOLO el hash
  await db.keys.create({ userId, name, scopes, hash: hashKey(apiKey), active: true, createdAt: new Date() });

  res.status(201).json({
    message: 'Guarda esta key, no se mostrará de nuevo',
    apiKey,
    name,
    scopes
  });
});

// Endpoint protegido
app.get('/v1/versos/random', auth, requireScope('read'), (req, res) => {
  res.json({ verso: "El viento pasa y deja su nombre en la arena.", autor: "Anónimo" });
});

app.listen(3000, () => console.log('verso-api en http://localhost:3000'));