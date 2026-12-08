const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const {
  buildUniquePublicId,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
  buildVideoPosterUrl,
} = require('../config/cloudinary');
const { requireAdmin } = require('../middleware/auth');
const { upload, validateUploadedFileSizes } = require('../middleware/upload');
const Admin = require('../models/Admin');
const Settings = require('../models/Settings');
const Rate = require('../models/Rate');
const Product = require('../models/Product');
const MediaItem = require('../models/MediaItem');
const Enquiry = require('../models/Enquiry');
const {
  validatePriceRange,
  isSafeHttpUrl,
  sanitizeString,
  normalizePkPhoneToWa,
} = require('../utils/brickMath');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

const CATEGORY_TO_FOLDER = {
  kiln: 'bricks/kiln',
  trucks: 'bricks/trucks',
  loading: 'bricks/loading',
  'size-check': 'bricks/size-check',
  videos: 'bricks/videos',
  products: 'bricks/products',
  gallery: 'bricks/gallery',
};

function isHttpsRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setAuthCookie(req, res, token) {
  res.cookie('admin_token', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.isProd && isHttpsRequest(req),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

// --- Auth ---
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, admin.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: admin._id.toString(), email: admin.email },
      env.jwtSecret,
      { expiresIn: '7d' }
    );

    setAuthCookie(req, res, token);
    return res.json({ ok: true, email: admin.email });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('admin_token', {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.isProd && isHttpsRequest(req),
    path: '/',
  });
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ id: req.admin.id, email: req.admin.email });
});

router.put('/password', requireAdmin, async (req, res, next) => {
  try {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const admin = await Admin.findById(req.admin.id);
    if (!admin) {
      return res.status(404).json({ error: 'Admin account not found.' });
    }

    const valid = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    await admin.save();

    return res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// --- Rates ---
router.put('/rates', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    const updates = Array.isArray(body.rates) ? body.rates : [];
    const trolleySize = body.trolleySize != null ? Number(body.trolleySize) : null;

    if (trolleySize != null && (!Number.isFinite(trolleySize) || trolleySize < 100 || trolleySize > 100000)) {
      return res.status(400).json({ error: 'Trolley size must be a valid number between 100 and 100,000.' });
    }

    const now = new Date();
    for (const item of updates) {
      const grade = typeof item.grade === 'string' ? item.grade.trim().toLowerCase() : '';
      if (grade !== 'awwal' && grade !== 'doem') {
        return res.status(400).json({ error: 'Rate grade must be "awwal" or "doem".' });
      }
      const check = validatePriceRange(item.minPrice, item.maxPrice);
      if (!check.valid) {
        return res.status(400).json({ error: `${grade.toUpperCase()}: ${check.error}` });
      }

      const defaultLabel = grade === 'awwal' ? 'Awwal (First Class)' : 'Doem (Second Class)';
      await Rate.findOneAndUpdate(
        { grade },
        {
          $set: {
            grade,
            label: sanitizeString(item.label || defaultLabel, 80) || defaultLabel,
            minPrice: check.min,
            maxPrice: check.max,
            updatedAt: now,
          },
        },
        { upsert: true, new: true }
      );
    }

    if (trolleySize != null) {
      await Settings.findOneAndUpdate(
        { key: 'singleton' },
        { $set: { trolleySize: Math.round(trolleySize) } },
        { upsert: true }
      );
    }

    const rates = await Rate.find({ grade: { $in: ['awwal', 'doem'] } }).lean();
    res.json({ ok: true, updatedAt: now, rates });
  } catch (err) {
    next(err);
  }
});

// --- Products ---
router.get('/products', requireAdmin, async (req, res, next) => {
  try {
    const products = await Product.find().sort({ order: 1, createdAt: 1 }).lean();
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

router.post('/products', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = sanitizeString(body.name, 120);
    if (name.length < 2) {
      return res.status(400).json({ error: 'Product name is required.' });
    }

    const grade = ['awwal', 'doem', 'other'].includes(body.grade) ? body.grade : 'awwal';
    let minPrice = body.minPrice !== '' && body.minPrice != null ? Number(body.minPrice) : null;
    let maxPrice = body.maxPrice !== '' && body.maxPrice != null ? Number(body.maxPrice) : null;

    if (minPrice != null || maxPrice != null) {
      const check = validatePriceRange(minPrice ?? maxPrice, maxPrice ?? minPrice);
      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }
      minPrice = check.min;
      maxPrice = check.max;
    }

    const images = Array.isArray(body.images)
      ? body.images
          .filter((img) => img && isSafeHttpUrl(img.url, false) && typeof img.publicId === 'string')
          .map((img) => ({ url: img.url.trim(), publicId: img.publicId.trim() }))
      : [];

    const maxOrderDoc = await Product.findOne().sort({ order: -1 }).select('order').lean();
    const nextOrder = body.order != null && Number.isFinite(Number(body.order))
      ? Number(body.order)
      : ((maxOrderDoc?.order || 0) + 1);

    const product = await Product.create({
      name,
      nameUr: sanitizeString(body.nameUr || '', 160),
      grade,
      description: sanitizeString(body.description || '', 800),
      descriptionUr: sanitizeString(body.descriptionUr || '', 800),
      sizeText: sanitizeString(body.sizeText || '', 80),
      minPrice,
      maxPrice,
      images,
      visible: body.visible !== false,
      order: nextOrder,
    });

    res.status(201).json({ ok: true, product });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const body = req.body || {};
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    if (body.name !== undefined) {
      const name = sanitizeString(body.name, 120);
      if (name.length < 2) {
        return res.status(400).json({ error: 'Product name must be at least 2 characters.' });
      }
      product.name = name;
    }
    if (body.nameUr !== undefined) product.nameUr = sanitizeString(body.nameUr, 160);
    if (body.grade !== undefined && ['awwal', 'doem', 'other'].includes(body.grade)) {
      product.grade = body.grade;
    }
    if (body.description !== undefined) product.description = sanitizeString(body.description, 800);
    if (body.descriptionUr !== undefined) product.descriptionUr = sanitizeString(body.descriptionUr, 800);
    if (body.sizeText !== undefined) product.sizeText = sanitizeString(body.sizeText, 80);

    if (body.minPrice !== undefined || body.maxPrice !== undefined) {
      const rawMin = body.minPrice;
      const rawMax = body.maxPrice;
      if ((rawMin === '' || rawMin === null) && (rawMax === '' || rawMax === null)) {
        product.minPrice = null;
        product.maxPrice = null;
      } else {
        const min = Number(rawMin ?? rawMax);
        const max = Number(rawMax ?? rawMin);
        const check = validatePriceRange(min, max);
        if (!check.valid) {
          return res.status(400).json({ error: check.error });
        }
        product.minPrice = check.min;
        product.maxPrice = check.max;
      }
    }

    if (Array.isArray(body.images)) {
      product.images = body.images
        .filter((img) => img && isSafeHttpUrl(img.url, false) && typeof img.publicId === 'string')
        .map((img) => ({ url: img.url.trim(), publicId: img.publicId.trim() }));
    }

    if (body.visible !== undefined) product.visible = Boolean(body.visible);
    if (body.order !== undefined && Number.isFinite(Number(body.order))) {
      product.order = Number(body.order);
    }

    await product.save();
    res.json({ ok: true, product });
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id/order', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const direction = req.body?.direction === 'up' ? 'up' : 'down';
    const all = await Product.find().sort({ order: 1, createdAt: 1 });
    const idx = all.findIndex((p) => p._id.toString() === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Product not found.' });

    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx >= 0 && swapIdx < all.length) {
      const temp = all[idx];
      all[idx] = all[swapIdx];
      all[swapIdx] = temp;
      await Promise.all(
        all.map((p, i) => Product.updateOne({ _id: p._id }, { $set: { order: i + 1 } }))
      );
    }

    const updated = await Product.find().sort({ order: 1, createdAt: 1 }).lean();
    res.json({ ok: true, products: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });

    await Product.deleteOne({ _id: product._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Product image upload (multiple)
router.post(
  '/upload',
  requireAdmin,
  upload.array('files', 10),
  validateUploadedFileSizes,
  async (req, res, next) => {
    try {
      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({ error: 'Please select at least one image file.' });
      }

      const uploaded = [];
      for (const file of files) {
        if (file.mimetype === 'video/mp4') {
          return res.status(400).json({ error: 'Product upload accepts images only (jpg, png, webp).' });
        }
        const publicId = buildUniquePublicId('product');
        const result = await uploadBufferToCloudinary(file.buffer, {
          assetFolder: 'bricks/products',
          publicId,
          resourceType: 'image',
        });
        uploaded.push({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
        });
      }

      res.status(201).json({ ok: true, files: uploaded });
    } catch (err) {
      next(err);
    }
  }
);

// --- Gallery / Media ---
router.get('/media', requireAdmin, async (req, res, next) => {
  try {
    const items = await MediaItem.find().sort({ order: 1, createdAt: 1 }).lean();
    res.json({ media: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/media',
  requireAdmin,
  upload.array('files', 20),
  validateUploadedFileSizes,
  async (req, res, next) => {
    try {
      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({ error: 'Please select at least one file to upload.' });
      }

      const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim().toLowerCase() : 'kiln';
      const caption = sanitizeString(req.body?.caption || '', 200);
      const captionUr = sanitizeString(req.body?.captionUr || '', 200);

      const maxOrderDoc = await MediaItem.findOne().sort({ order: -1 }).select('order').lean();
      let nextOrder = (maxOrderDoc?.order || 0) + 1;

      const created = [];
      for (const file of files) {
        const isVideo = file.mimetype === 'video/mp4';
        const category = isVideo
          ? 'videos'
          : (CATEGORY_TO_FOLDER[rawCategory] ? rawCategory : 'gallery');
        const assetFolder = CATEGORY_TO_FOLDER[category] || 'bricks/gallery';
        const publicId = buildUniquePublicId(category);

        const result = await uploadBufferToCloudinary(file.buffer, {
          assetFolder,
          publicId,
          resourceType: isVideo ? 'video' : 'image',
        });

        const item = await MediaItem.create({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: isVideo ? 'video' : 'image',
          category,
          caption: caption || (isVideo ? 'Brick kiln video' : 'Kiln photo'),
          captionUr,
          width: result.width || null,
          height: result.height || null,
          duration: isVideo ? (result.duration || null) : null,
          poster: isVideo ? buildVideoPosterUrl(result.public_id) : '',
          order: nextOrder++,
        });

        created.push(item);
      }

      res.status(201).json({ ok: true, media: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/media/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }
    const item = await MediaItem.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Media item not found.' });

    const body = req.body || {};
    if (body.caption !== undefined) item.caption = sanitizeString(body.caption, 200);
    if (body.captionUr !== undefined) item.captionUr = sanitizeString(body.captionUr, 200);
    if (body.category !== undefined && CATEGORY_TO_FOLDER[body.category]) {
      item.category = body.category;
    }
    if (body.order !== undefined && Number.isFinite(Number(body.order))) {
      item.order = Number(body.order);
    }

    await item.save();
    res.json({ ok: true, media: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }
    const item = await MediaItem.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Media item not found.' });

    await deleteFromCloudinary(item.publicId, item.resourceType);
    await MediaItem.deleteOne({ _id: item._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Settings ---
router.put('/settings', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};

    const urlFields = ['mapLink', 'mapEmbedUrl', 'logoUrl', 'facebook', 'instagram', 'youtube'];
    for (const field of urlFields) {
      if (b[field] !== undefined && !isSafeHttpUrl(b[field], field === 'logoUrl')) {
        return res.status(400).json({ error: `Invalid URL provided for ${field}.` });
      }
    }

    // Validate mapEmbedUrl specifically if user pasted full <iframe> tag or URL
    let cleanMapEmbedUrl = sanitizeString(b.mapEmbedUrl || '', 1000);
    if (cleanMapEmbedUrl.startsWith('<iframe')) {
      const match = cleanMapEmbedUrl.match(/src=["']([^"']+)["']/i);
      cleanMapEmbedUrl = match ? match[1] : '';
    }
    if (cleanMapEmbedUrl && !isSafeHttpUrl(cleanMapEmbedUrl, false)) {
      return res.status(400).json({ error: 'Invalid Google Maps embed URL.' });
    }

    const brickLength = Number(b.brickLength);
    const brickWidth = Number(b.brickWidth);
    const brickHeight = Number(b.brickHeight);
    const trolleySize = Number(b.trolleySize);

    if (!Number.isFinite(brickLength) || brickLength <= 0 || brickLength > 50) {
      return res.status(400).json({ error: 'Brick length must be a valid positive number.' });
    }
    if (!Number.isFinite(brickWidth) || brickWidth <= 0 || brickWidth > 50) {
      return res.status(400).json({ error: 'Brick width must be a valid positive number.' });
    }
    if (!Number.isFinite(brickHeight) || brickHeight <= 0 || brickHeight > 50) {
      return res.status(400).json({ error: 'Brick height must be a valid positive number.' });
    }
    if (!Number.isFinite(trolleySize) || trolleySize < 100 || trolleySize > 100000) {
      return res.status(400).json({ error: 'Trolley size must be between 100 and 100,000.' });
    }

    const phone1 = sanitizeString(b.phone1 || '0340-7083883', 30);
    const phone2 = sanitizeString(b.phone2 || '+92 319 3556293', 30);
    const whatsapp1 = normalizePkPhoneToWa(b.whatsapp1 || phone1);
    const whatsapp2 = normalizePkPhoneToWa(b.whatsapp2 || phone2);

    let statsItems = [];
    if (Array.isArray(b.statsItems)) {
      statsItems = b.statsItems
        .slice(0, 4)
        .filter((it) => it && (sanitizeString(it.number, 40) || sanitizeString(it.label, 80)))
        .map((it) => ({
          number: sanitizeString(it.number || '', 40),
          label: sanitizeString(it.label || '', 80),
          labelUr: sanitizeString(it.labelUr || '', 100),
        }));
    }

    let serviceCities = null;
    if (Array.isArray(b.serviceCities)) {
      serviceCities = b.serviceCities
        .slice(0, 50)
        .map((c) => ({
          name: sanitizeString(c && c.name ? c.name : '', 80),
          nameUr: sanitizeString(c && c.nameUr ? c.nameUr : '', 100),
        }))
        .filter((c) => c.name.length > 0);
    }

    const updateDoc = {
      businessName: sanitizeString(b.businessName || Settings.DEFAULT_BUSINESS_NAME, 120) || Settings.DEFAULT_BUSINESS_NAME,
      businessName_ur: sanitizeString(b.businessName_ur || Settings.DEFAULT_BUSINESS_NAME_UR, 160) || Settings.DEFAULT_BUSINESS_NAME_UR,
      tagline: sanitizeString(b.tagline || '', 220),
      tagline_ur: sanitizeString(b.tagline_ur || '', 260),
      heroTitle: sanitizeString(b.heroTitle || '', 180),
      heroTitle_ur: sanitizeString(b.heroTitle_ur || '', 220),
      heroSubtitle: sanitizeString(b.heroSubtitle || '', 400),
      heroSubtitle_ur: sanitizeString(b.heroSubtitle_ur || '', 450),
      aboutText: sanitizeString(b.aboutText || '', 2000),
      aboutText_ur: sanitizeString(b.aboutText_ur || '', 2000),
      phone1,
      phone2,
      whatsapp1,
      whatsapp2,
      address: sanitizeString(b.address || 'Lahore, Punjab, Pakistan', 240),
      mapLink: sanitizeString(b.mapLink || 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16', 400),
      mapEmbedUrl: cleanMapEmbedUrl,
      brickLength,
      brickWidth,
      brickHeight,
      trolleySize: Math.round(trolleySize),
      deliveryNote: sanitizeString(b.deliveryNote || '', 500),
      logoUrl: sanitizeString(b.logoUrl || '/assets/aistudio/logo_4486b9d7.png', 400) || '/assets/aistudio/logo_4486b9d7.png',
      facebook: sanitizeString(b.facebook || '', 300),
      instagram: sanitizeString(b.instagram || '', 300),
      youtube: sanitizeString(b.youtube || '', 300),
      openingHours: sanitizeString(b.openingHours || '', 120),
      animationsEnabled: b.animationsEnabled !== false,
    };

    if (statsItems.length > 0) {
      updateDoc.statsItems = statsItems;
    }
    if (serviceCities !== null) {
      updateDoc.serviceCities = serviceCities;
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'singleton' },
      { $set: updateDoc },
      { upsert: true, new: true }
    ).lean();

    res.json({ ok: true, settings });
  } catch (err) {
    next(err);
  }
});

// --- Enquiries ---
router.get('/enquiries', requireAdmin, async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const filter = {};
    if (status === 'new' || status === 'done') {
      filter.status = status;
    }

    const enquiries = await Enquiry.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ enquiries });
  } catch (err) {
    next(err);
  }
});

router.patch('/enquiries/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID.' });
    }
    const status = req.body?.status === 'done' ? 'done' : 'new';
    const enquiry = await Enquiry.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    ).lean();

    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json({ ok: true, enquiry });
  } catch (err) {
    next(err);
  }
});

router.delete('/enquiries/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID.' });
    }
    const result = await Enquiry.deleteOne({ _id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Enquiry not found.' });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
