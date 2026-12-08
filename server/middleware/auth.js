const jwt = require('jsonwebtoken');
const env = require('../config/env');

function verifyOriginIfPresent(req) {
  const origin = req.get('origin');
  if (!origin) return true;
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const token = req.cookies && req.cookies.admin_token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifyOriginIfPresent(req)) {
    return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (!decoded || !decoded.id || !decoded.email) {
      return res.status(401).json({ error: 'Invalid session.' });
    }
    req.admin = { id: decoded.id, email: decoded.email };
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid.' });
  }
}

module.exports = { requireAdmin };
