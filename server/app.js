const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

const env = require('./config/env');
const { connectDB } = require('./config/db');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
      mediaSrc: ["'self'", 'https://res.cloudinary.com'],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameSrc: ['https://www.google.com', 'https://maps.google.com'],
      connectSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

function isValidAdminCookie(req) {
  const token = req.cookies && req.cookies.admin_token;
  if (!token) return false;
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    return Boolean(decoded && decoded.id && decoded.email);
  } catch {
    return false;
  }
}

// Protect admin dashboard HTML routes before static middleware
app.get(['/admin', '/admin/', '/admin/dashboard', '/admin/dashboard.html'], (req, res) => {
  if (!isValidAdminCookie(req)) {
    return res.redirect('/admin/login');
  }
  return res.sendFile(path.join(__dirname, '../public/admin/dashboard.html'));
});

app.get(['/admin/login', '/admin/login.html'], (req, res) => {
  if (isValidAdminCookie(req)) {
    return res.redirect('/admin/dashboard.html');
  }
  return res.sendFile(path.join(__dirname, '../public/admin/login.html'));
});

// Cache headers for static assets
const publicDir = path.join(__dirname, '../public');
app.use('/css', express.static(path.join(publicDir, 'css'), { maxAge: '7d' }));
app.use('/js', express.static(path.join(publicDir, 'js'), { maxAge: '7d' }));
app.use('/assets', express.static(path.join(publicDir, 'assets'), { maxAge: '7d' }));
app.use(express.static(publicDir, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// Pretty URLs for public pages
const PAGE_MAP = {
  '/': 'index.html',
  '/products': 'products.html',
  '/rates': 'rates.html',
  '/gallery': 'gallery.html',
  '/about': 'about.html',
  '/contact': 'contact.html',
};

for (const [routePath, filename] of Object.entries(PAGE_MAP)) {
  app.get(routePath, (req, res) => {
    res.sendFile(path.join(publicDir, filename));
  });
}

// API routes
app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  try {
    await connectDB();
  } catch {
    console.error('Server starting without active MongoDB connection check—verify MONGO_URI.');
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`Brick Kiln server running at http://localhost:${env.port}`);
    console.log(`Open the site in your browser at http://localhost:${env.port} (do not open HTML files directly via file://).`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nPort ${env.port} is already in use (EADDRINUSE).`);
      console.error(`Fix: run "lsof -i :${env.port}" and "kill <PID>", or change PORT in your .env file.\n`);
      process.exit(1);
    }
    throw err;
  });
}

start();
