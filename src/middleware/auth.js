const { hashKey } = require('../utils/generateKey');
// Simulación de DB, reemplaza por Postgres/Mongo
const db = require('../db'); 

async function auth(req, res, next) {
  const apiKey = req.header('x-api-key') || req.header('Authorization')?.replace('Bearer ', '');

  if (!apiKey) return res.status(401).json({ error: 'Falta x-api-key' });

  const keyRecord = await db.keys.findOne({ hash: hashKey(apiKey), active: true });
  if (!keyRecord) return res.status(403).json({ error: 'API Key inválida o revocada' });

  req.user = { id: keyRecord.userId, scopes: keyRecord.scopes };
  next();
}

function requireScope(scope) {
  return (req, res, next) => {
    if (!req.user.scopes.includes(scope)) return res.status(403).json({ error: `Necesitas permiso: ${scope}` });
    next();
  };
}

module.exports = { auth, requireScope };