const cloudinary = require('cloudinary').v2;
const crypto = require('crypto');
const env = require('./env');

cloudinary.config({
  cloud_name: env.cloudinary.cloudName,
  api_key: env.cloudinary.apiKey,
  api_secret: env.cloudinary.apiSecret,
  secure: true,
});

function buildUniquePublicId(prefix) {
  const cleanPrefix = String(prefix || 'media')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'media';
  const suffix = crypto.randomBytes(4).toString('hex');
  return `${cleanPrefix}-${Date.now()}-${suffix}`;
}

function uploadBufferToCloudinary(buffer, { assetFolder, publicId, resourceType = 'image', overwrite = false }) {
  return new Promise((resolve, reject) => {
    const options = {
      resource_type: resourceType,
      asset_folder: assetFolder,
      public_id: publicId,
      overwrite,
    };

    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });

    stream.end(buffer);
  });
}

async function deleteFromCloudinary(publicId, resourceType = 'image') {
  if (!publicId) return null;
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType === 'video' ? 'video' : 'image',
    invalidate: true,
  });
  return result;
}

function buildVideoPosterUrl(publicId) {
  if (!publicId) return '';
  return `https://res.cloudinary.com/${env.cloudinary.cloudName}/video/upload/so_0,f_jpg,q_auto,w_800/${publicId}.jpg`;
}

module.exports = {
  cloudinary,
  buildUniquePublicId,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
  buildVideoPosterUrl,
};
