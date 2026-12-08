const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const REQUIRED_VARS = [
  'MONGO_URI',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'JWT_SECRET',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
];

function loadEnv() {
  for (const key of REQUIRED_VARS) {
    if (!process.env[key] || String(process.env[key]).trim() === '') {
      console.error(`FATAL: Missing required environment variable "${key}". Check your .env file.`);
      process.exit(1);
    }
  }

  const port = Number(process.env.PORT) || 3000;
  const nodeEnv = process.env.NODE_ENV || 'development';

  return {
    port,
    nodeEnv,
    isProd: nodeEnv === 'production',
    mongoUri: process.env.MONGO_URI.trim(),
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      apiKey: process.env.CLOUDINARY_API_KEY.trim(),
      apiSecret: process.env.CLOUDINARY_API_SECRET.trim(),
    },
    jwtSecret: process.env.JWT_SECRET.trim(),
    adminEmail: process.env.ADMIN_EMAIL.trim().toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD,
  };
}

module.exports = loadEnv();
