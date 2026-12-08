const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { cloudinary } = require('../config/cloudinary');
const Settings = require('../models/Settings');
const Rate = require('../models/Rate');
const Product = require('../models/Product');
const MediaItem = require('../models/MediaItem');
const Enquiry = require('../models/Enquiry');
const { computeTrolleyRange, sanitizeString } = require('../utils/brickMath');

const router = express.Router();

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many enquiries sent from this IP. Please try again in 15 minutes or call/WhatsApp us directly.' },
});

const ALLOWED_MEDIA_CATEGORIES = new Set(['kiln', 'trucks', 'loading', 'size-check', 'videos', 'gallery', 'products']);
const ALLOWED_GRADES = new Set(['awwal', 'doem', 'both', 'other']);

async function getSingletonSettings() {
  let doc = await Settings.findOne({ key: 'singleton' }).lean();
  if (!doc) {
    doc = new Settings({ key: 'singleton' }).toObject();
  }
  return doc;
}

router.get('/settings', async (req, res, next) => {
  try {
    const s = await getSingletonSettings();
    res.json({
      cloudName: env.cloudinary.cloudName,
      businessName: s.businessName || Settings.DEFAULT_BUSINESS_NAME,
      businessName_ur: s.businessName_ur || Settings.DEFAULT_BUSINESS_NAME_UR,
      tagline: s.tagline || '',
      tagline_ur: s.tagline_ur || '',
      heroTitle: s.heroTitle || '',
      heroTitle_ur: s.heroTitle_ur || '',
      heroSubtitle: s.heroSubtitle || '',
      heroSubtitle_ur: s.heroSubtitle_ur || '',
      aboutText: s.aboutText || '',
      aboutText_ur: s.aboutText_ur || '',
      phone1: s.phone1 || '0340-7083883',
      phone2: s.phone2 || '+92 319 3556293',
      whatsapp1: s.whatsapp1 || '923407083883',
      whatsapp2: s.whatsapp2 || '923193556293',
      address: s.address || 'Lahore, Punjab, Pakistan',
      mapLink: s.mapLink || 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16',
      mapEmbedUrl: s.mapEmbedUrl || '',
      brickLength: Number(s.brickLength) || 9,
      brickWidth: Number(s.brickWidth) || 4.5,
      brickHeight: Number(s.brickHeight) || 3,
      trolleySize: Number(s.trolleySize) || 12000,
      deliveryNote: s.deliveryNote || '',
      logoUrl: (!s.logoUrl || s.logoUrl === '/assets/logo.svg') ? '/assets/aistudio/logo_4486b9d7.png' : s.logoUrl,
      facebook: s.facebook || '',
      instagram: s.instagram || '',
      youtube: s.youtube || '',
      openingHours: s.openingHours || '',
      geoLat: s.geoLat ?? null,
      geoLng: s.geoLng ?? null,
      statsItems: Array.isArray(s.statsItems) ? s.statsItems.slice(0, 4) : [],
      serviceCities: Array.isArray(s.serviceCities) && s.serviceCities.length > 0
        ? s.serviceCities
        : Settings.DEFAULT_SERVICE_CITIES,
      animationsEnabled: s.animationsEnabled !== false,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/rates', async (req, res, next) => {
  try {
    const [settings, rates] = await Promise.all([
      getSingletonSettings(),
      Rate.find({ grade: { $in: ['awwal', 'doem'] } }).lean(),
    ]);

    const trolleySize = Number(settings.trolleySize) || 12000;
    const orderMap = { awwal: 1, doem: 2 };
    const sorted = rates.sort((a, b) => (orderMap[a.grade] || 9) - (orderMap[b.grade] || 9));

    let latestUpdate = null;
    const items = sorted.map((r) => {
      if (r.updatedAt && (!latestUpdate || new Date(r.updatedAt) > new Date(latestUpdate))) {
        latestUpdate = r.updatedAt;
      }
      const computed = computeTrolleyRange(r.minPrice, r.maxPrice, trolleySize);
      return {
        grade: r.grade,
        label: r.label,
        minPrice: r.minPrice,
        maxPrice: r.maxPrice,
        minTrolleyPrice: computed.minTrolleyPrice,
        maxTrolleyPrice: computed.maxTrolleyPrice,
        trolleySize,
        updatedAt: r.updatedAt,
      };
    });

    res.json({
      trolleySize,
      updatedAt: latestUpdate,
      rates: items,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const [settings, rates, products] = await Promise.all([
      getSingletonSettings(),
      Rate.find().lean(),
      Product.find({ visible: true }).sort({ order: 1, createdAt: 1 }).lean(),
    ]);

    const trolleySize = Number(settings.trolleySize) || 12000;
    const defaultSizeText = `${settings.brickLength || 9} × ${settings.brickWidth || 4.5} × ${settings.brickHeight || 3} in`;
    const rateByGrade = new Map(rates.map((r) => [r.grade, r]));

    const items = products.map((p) => {
      const gradeRate = rateByGrade.get(p.grade);
      const minPrice = p.minPrice != null ? Number(p.minPrice) : (gradeRate ? gradeRate.minPrice : 0);
      const maxPrice = p.maxPrice != null ? Number(p.maxPrice) : (gradeRate ? gradeRate.maxPrice : minPrice);
      const computed = computeTrolleyRange(minPrice, maxPrice, trolleySize);

      return {
        _id: p._id,
        name: p.name,
        nameUr: p.nameUr || '',
        grade: p.grade,
        description: p.description || '',
        descriptionUr: p.descriptionUr || '',
        sizeText: p.sizeText || defaultSizeText,
        minPrice,
        maxPrice,
        minTrolleyPrice: computed.minTrolleyPrice,
        maxTrolleyPrice: computed.maxTrolleyPrice,
        trolleySize,
        images: Array.isArray(p.images) ? p.images : [],
        order: p.order || 0,
      };
    });

    res.json({ products: items });
  } catch (err) {
    next(err);
  }
});

router.get('/media', async (req, res, next) => {
  try {
    const rawCat = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const filter = {};
    if (rawCat && rawCat !== 'all') {
      if (!ALLOWED_MEDIA_CATEGORIES.has(rawCat)) {
        return res.status(400).json({ error: 'Invalid media category.' });
      }
      filter.category = rawCat;
    }

    const items = await MediaItem.find(filter)
      .sort({ order: 1, createdAt: 1 })
      .select('url publicId resourceType category caption captionUr width height duration poster order createdAt')
      .lean();

    res.json({ media: items });
  } catch (err) {
    next(err);
  }
});

router.post('/enquiries', enquiryLimiter, async (req, res, next) => {
  try {
    const body = req.body || {};

    // Honeypot check against automated bots
    if (body.website && String(body.website).trim().length > 0) {
      return res.status(201).json({ ok: true, message: 'Enquiry received.' });
    }

    const name = sanitizeString(body.name, 100);
    const phone = sanitizeString(body.phone, 30);
    const city = sanitizeString(body.city || '', 80);
    const quantity = sanitizeString(body.quantity || '', 60);
    const rawGrade = typeof body.grade === 'string' ? body.grade.trim().toLowerCase() : 'awwal';
    const grade = ALLOWED_GRADES.has(rawGrade) ? rawGrade : 'awwal';
    const message = sanitizeString(body.message || '', 1000);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please enter a valid phone or WhatsApp number.' });
    }

    const enquiry = await Enquiry.create({
      name,
      phone,
      city,
      quantity,
      grade,
      message,
      status: 'new',
    });

    return res.status(201).json({
      ok: true,
      id: enquiry._id,
      message: 'Your enquiry has been saved. We will contact you shortly.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/health', async (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;
  let cloudinaryOk = false;
  try {
    const ping = await cloudinary.api.ping();
    cloudinaryOk = ping && ping.status === 'ok';
  } catch {
    cloudinaryOk = false;
  }

  const statusCode = mongoOk && cloudinaryOk ? 200 : 503;
  res.status(statusCode).json({
    mongo: mongoOk ? 'ok' : 'error',
    cloudinary: cloudinaryOk ? 'ok' : 'error',
  });
});

module.exports = router;
