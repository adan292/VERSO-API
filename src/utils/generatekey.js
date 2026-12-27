const crypto = require('crypto');

function generateApiKey(name = 'live') {
  // verso_live_a1b2c3d4e5f6...
  const random = crypto.randomBytes(24).toString('hex');
  return `verso_${name}_${random}`;
}

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

module.exports = { generateApiKey, hashKey };