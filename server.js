require('dotenv').config(); // <-- Lee el .env en local, en Render lee el panel

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'cambia_esto_en_render';
const MASTER_KEY = process.env.API_KEY || 'verso-key-2027'; // tu llave maestra de admin

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/api/', rateLimit({ windowMs: 15*60*1000, max: 200 }));

let users = []; // luego lo pasamos a MongoDB

// Genera apikey tipo: verso_Adan_a8f3k9...
const generateApiKey = (username) => {
  return `verso_${username}_${crypto.randomBytes(12).toString('hex')}`;
};

// Middleware API Key: acepta la maestra O la de un usuario registrado
const checkApiKey = (req, res, next) => {
  const key = req.headers['x-api-key'] || req.query.apikey;
  if (!key) return res.status(401).json({ status:false, error:"Falta apikey. Regístrate en /api/auth/register" });

  if (key === MASTER_KEY) { req.user = { username: "admin", plan: "owner" }; return next(); }

  const user = users.find(u => u.apikey === key);
  if (!user) return res.status(401).json({ status:false, error:"API Key inválida" });
  if (user.limit <= 0) return res.status(429).json({ status:false, error:"Sin límite. Renueva tu plan" });

  user.limit--; // descuenta 1 uso
  req.user = user;
  next();
};

const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ status:false, error:"Token requerido" });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(403).json({ status:false, error:"Token expirado" }); }
};

// --- PÚBLICAS ---
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'public/index.html')));

app.get('/api/status', (req,res)=> res.json({
  status:true, name:"VERSO-API", version:"1.0.0",
  developers:["Adán","DuarteXV","axelix09"], users: users.length
}));

app.get('/api/developers', (req,res)=> res.json({
  status:true, team:[
    { name:"Adán", role:"Founder / Lead Developer" },
    { name:"DuarteXV", role:"Backend Developer" },
    { name:"axelix09", role:"Frontend / API Designer" }
  ]
}));

// --- AUTH ---
app.post('/api/auth/register', async (req,res)=>{
  const { username, email, password } = req.body;
  if(!username || !password) return res.status(400).json({status:false,error:"Faltan username y password"});
  if(users.find(u=>u.username===username)) return res.status(400).json({status:false,error:"Usuario ya existe"});

  const hash = await bcrypt.hash(password, 10);
  const apikey = generateApiKey(username);

  const user = { id: Date.now(), username, email, password:hash, apikey, plan:"free", limit:100 };
  users.push(user);

  res.json({ 
    status:true, 
    message:"Bienvenido a VERSO-API", 
    user:{ username, plan:"free", limit:100, apikey } // <-- aquí le entregas su key
  });
});

app.post('/api/auth/login', async (req,res)=>{
  const { username, password } = req.body;
  const user = users.find(u=>u.username===username);
  if(!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({status:false,error:"Credenciales incorrectas"});

  const token = jwt.sign({id:user.id, username:user.username}, JWT_SECRET, {expiresIn:'7d'});
  res.json({ status:true, token, user:{ username:user.username, plan:user.plan, limit:user.limit, apikey:user.apikey } });
});

app.get('/api/auth/me', auth, (req,res)=>{
  const user = users.find(u=>u.id===req.user.id);
  res.json({status:true, user:{ username:user.username, plan:user.plan, limit:user.limit, apikey:user.apikey }});
});

// Regenerar apikey si se la roban
app.post('/api/auth/reset-apikey', auth, (req,res)=>{
  const user = users.find(u=>u.id===req.user.id);
  user.apikey = generateApiKey(user.username);
  res.json({status:true, new_apikey:user.apikey});
});

// --- ENDPOINTS PROTEGIDOS ---
app.get('/api/anime/random', checkApiKey, (req,res)=>{
  res.json({ status:true, creator:"Adán, DuarteXV, axelix09", user:req.user.username, limit_restante:req.user.limit, result:"https://i.waifu.pics/example.jpg" });
});

app.get('/api/ai/chat', checkApiKey, (req,res)=>{
  const { q } = req.query;
  if(!q) return res.status(400).json({status:false,error:"Falta ?q="});
  res.json({ status:true, query:q, response:`VERSO AI responde a: ${q}`, limit_restante:req.user.limit });
});

app.listen(PORT, ()=> console.log(`VERSO-API activa en puerto ${PORT}`));