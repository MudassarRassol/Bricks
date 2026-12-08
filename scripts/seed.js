const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const env = require('../server/config/env');
const { connectDB } = require('../server/config/db');
const { cloudinary, buildVideoPosterUrl } = require('../server/config/cloudinary');
const Admin = require('../server/models/Admin');
const Settings = require('../server/models/Settings');
const Rate = require('../server/models/Rate');
const Product = require('../server/models/Product');
const MediaItem = require('../server/models/MediaItem');

const CATEGORY_TO_FOLDER = {
  kiln: 'bricks/kiln',
  trucks: 'bricks/trucks',
  loading: 'bricks/loading',
  'size-check': 'bricks/size-check',
  videos: 'bricks/videos',
  products: 'bricks/products',
  gallery: 'bricks/gallery',
};

const DEFAULT_CAPTIONS = {
  kiln: { en: 'Machine-made red bricks stacked at our Lahore kiln', ur: 'لاہور بھٹے پر مشین سے بنی سرخ اینٹوں کے چٹے' },
  trucks: { en: 'Loaded brick transport ready for dispatch', ur: 'ترسیل کے لیے اینٹوں سے بھرا ٹرک' },
  loading: { en: 'Careful loading of uniform machine-made bricks', ur: 'یکساں سائز کی اینٹوں کی احتیاط سے لوڈنگ' },
  'size-check': { en: 'Brick size verified against a steel ruler', ur: 'اسٹیل رولر سے اینٹ کے سائز کی تصدیق' },
  videos: { en: 'Brick kiln operations and loading clip', ur: 'بھٹے پر کام اور لوڈنگ کی ویڈیو' },
};

function sanitizePublicId(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
}

async function ensureAdmin() {
  const existingCount = await Admin.countDocuments();
  if (existingCount > 0) {
    console.log('Admin: skipped (existing admin account preserved).');
    return;
  }
  const passwordHash = await bcrypt.hash(env.adminPassword, 12);
  await Admin.create({
    email: env.adminEmail,
    passwordHash,
  });
  console.log(`Admin: created (${env.adminEmail}).`);
}

async function ensureSettings() {
  // Clean up any stale legacy settings document with key "default" if singleton exists or create singleton
  const legacy = await Settings.findOne({ key: 'default' }).lean();
  const singleton = await Settings.findOne({ key: 'singleton' }).lean();

  if (!singleton) {
    const legacyName = legacy?.businessName && legacy.businessName !== '[BUSINESS NAME]'
      ? legacy.businessName
      : Settings.DEFAULT_BUSINESS_NAME;
    await Settings.create({
      key: 'singleton',
      businessName: legacyName,
      businessName_ur: legacy?.businessName_ur || Settings.DEFAULT_BUSINESS_NAME_UR,
      phone1: '0340-7083883',
      phone2: '+92 319 3556293',
      whatsapp1: '923407083883',
      whatsapp2: '923193556293',
      address: 'Lahore, Punjab, Pakistan',
      mapLink: 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16',
      mapEmbedUrl: '',
      brickLength: 9,
      brickWidth: 4.5,
      brickHeight: 3,
      trolleySize: 12000,
      deliveryNote: '',
      logoUrl: '/assets/aistudio/logo_4486b9d7.png',
      serviceCities: Settings.DEFAULT_SERVICE_CITIES.map((c) => ({ ...c })),
      animationsEnabled: true,
    });
    console.log('Settings: created default singleton.');
  } else {
    const patch = {};
    if (!singleton.businessName || singleton.businessName === '[BUSINESS NAME]') {
      patch.businessName = Settings.DEFAULT_BUSINESS_NAME;
    }
    if (!singleton.businessName_ur || !singleton.businessName_ur.trim()) {
      patch.businessName_ur = Settings.DEFAULT_BUSINESS_NAME_UR;
    }
    if (!singleton.logoUrl || singleton.logoUrl === '/assets/logo.svg') {
      patch.logoUrl = '/assets/aistudio/logo_4486b9d7.png';
    }
    if (!Array.isArray(singleton.serviceCities) || singleton.serviceCities.length === 0) {
      patch.serviceCities = Settings.DEFAULT_SERVICE_CITIES.map((c) => ({ ...c }));
    }
    if (typeof singleton.animationsEnabled !== 'boolean') {
      patch.animationsEnabled = true;
    }
    if (!Array.isArray(singleton.statsItems) || singleton.statsItems.length === 0) {
      patch.statsItems = [
        { number: '12,000', label: 'Bricks per trolley', labelUr: 'فی ٹرالا اینٹیں' },
        { number: 'Machine-made', label: 'Uniform size', labelUr: 'مشین سے بنی، یکساں سائز' },
        { number: '2', label: 'Grades: Awwal and Doem', labelUr: 'گریڈز: اول اور دوم' },
        { number: 'Call & WhatsApp', label: 'Quick order support', labelUr: 'کال اور واٹس ایپ سپورٹ' },
      ];
    }
    if (Object.keys(patch).length > 0) {
      await Settings.updateOne({ _id: singleton._id }, { $set: patch });
      console.log(`Settings: migrated missing/placeholder fields (${Object.keys(patch).join(', ')}).`);
    } else {
      console.log('Settings: skipped (already exists).');
    }
  }

  if (legacy) {
    await Settings.deleteOne({ _id: legacy._id });
  }
}

async function ensureRates() {
  const defaults = [
    { grade: 'awwal', label: 'Awwal (First Class)', minPrice: 16, maxPrice: 18 },
    { grade: 'doem', label: 'Doem (Second Class)', minPrice: 12, maxPrice: 14 },
  ];

  for (const r of defaults) {
    const res = await Rate.updateOne(
      { grade: r.grade },
      {
        $setOnInsert: {
          grade: r.grade,
          label: r.label,
          minPrice: r.minPrice,
          maxPrice: r.maxPrice,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
    console.log(`Rate (${r.grade}): ${res.upsertedCount ? 'created' : 'skipped (already exists)'}.`);
  }
}

async function seedFromLocalManifest(manifestPath) {
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const entries = JSON.parse(raw);
  const mediaRoot = path.dirname(manifestPath);

  const summary = { uploaded: 0, skipped: 0, failed: 0, errors: [] };
  let order = 1;

  for (const entry of entries) {
    const publicId = sanitizePublicId(entry.file);
    const category = CATEGORY_TO_FOLDER[entry.category] ? entry.category : 'kiln';
    const assetFolder = CATEGORY_TO_FOLDER[category];
    const resourceType = entry.type === 'video' ? 'video' : 'image';

    try {
      const existing = await MediaItem.findOne({ publicId });
      if (existing) {
        summary.skipped += 1;
        order += 1;
        continue;
      }

      const absFile = path.resolve(mediaRoot, entry.file);
      if (!fs.existsSync(absFile)) {
        throw new Error(`File not found: ${absFile}`);
      }

      let uploadRes;
      try {
        uploadRes = await cloudinary.uploader.upload(absFile, {
          resource_type: resourceType,
          asset_folder: assetFolder,
          public_id: publicId,
          overwrite: false,
        });
      } catch (cloudErr) {
        // If already exists on Cloudinary, retrieve existing resource metadata
        if (cloudErr && (cloudErr.http_code === 409 || /already exists/i.test(cloudErr.message || ''))) {
          uploadRes = await cloudinary.api.resource(publicId, { resource_type: resourceType });
        } else {
          throw cloudErr;
        }
      }

      let posterUrl = '';
      if (resourceType === 'video') {
        if (entry.poster) {
          const posterPath = path.resolve(mediaRoot, entry.poster);
          if (fs.existsSync(posterPath)) {
            const posterPublicId = `${publicId}-poster`;
            try {
              const posterRes = await cloudinary.uploader.upload(posterPath, {
                resource_type: 'image',
                asset_folder: 'bricks/videos',
                public_id: posterPublicId,
                overwrite: false,
              });
              posterUrl = posterRes.secure_url;
            } catch {
              posterUrl = buildVideoPosterUrl(uploadRes.public_id);
            }
          }
        }
        if (!posterUrl) {
          posterUrl = buildVideoPosterUrl(uploadRes.public_id);
        }
      }

      const fallbackCap = DEFAULT_CAPTIONS[category] || DEFAULT_CAPTIONS.kiln;
      await MediaItem.create({
        url: uploadRes.secure_url,
        publicId: uploadRes.public_id,
        resourceType,
        category,
        caption: entry.caption || fallbackCap.en,
        captionUr: entry.captionUr || fallbackCap.ur,
        width: uploadRes.width || null,
        height: uploadRes.height || null,
        duration: resourceType === 'video' ? (uploadRes.duration || null) : null,
        poster: posterUrl,
        order: order++,
      });
      summary.uploaded += 1;
    } catch (err) {
      summary.failed += 1;
      summary.errors.push(`${entry.file}: ${err.message}`);
    }
  }

  return summary;
}

async function seedFromExistingCloudinary() {
  const summary = { uploaded: 0, skipped: 0, failed: 0, errors: [] };
  const folderCategories = ['kiln', 'trucks', 'loading', 'size-check', 'videos'];

  // Collect all posters in bricks/videos so we can link them cleanly to their video items
  const posterMap = new Map();
  try {
    const vidFolder = await cloudinary.api.resources_by_asset_folder('bricks/videos', { max_results: 100 });
    for (const res of vidFolder.resources || []) {
      if (res.resource_type === 'image' && res.public_id.endsWith('-poster')) {
        posterMap.set(res.public_id.replace(/-poster$/, ''), res.secure_url);
      }
    }
  } catch (err) {
    summary.errors.push(`bricks/videos lookup: ${err.message}`);
  }

  let order = 1;
  for (const category of folderCategories) {
    const assetFolder = CATEGORY_TO_FOLDER[category];
    let resources = [];
    try {
      const resp = await cloudinary.api.resources_by_asset_folder(assetFolder, { max_results: 100 });
      resources = (resp.resources || []).filter((r) => !r.public_id.endsWith('-poster'));
      resources.sort((a, b) => a.public_id.localeCompare(b.public_id));
    } catch (err) {
      summary.failed += 1;
      summary.errors.push(`${assetFolder}: ${err.message}`);
      continue;
    }

    for (const res of resources) {
      try {
        // Remove stale prefixed duplicate if present (e.g. "bricks/kiln/kiln-01")
        await MediaItem.deleteMany({ publicId: `${assetFolder}/${res.public_id}` });

        const existing = await MediaItem.findOne({ publicId: res.public_id });
        if (existing) {
          summary.skipped += 1;
          order += 1;
          continue;
        }

        const isVideo = res.resource_type === 'video';
        const fallbackCap = DEFAULT_CAPTIONS[category] || DEFAULT_CAPTIONS.kiln;

        await MediaItem.create({
          url: res.secure_url,
          publicId: res.public_id,
          resourceType: isVideo ? 'video' : 'image',
          category,
          caption: fallbackCap.en,
          captionUr: fallbackCap.ur,
          width: res.width || null,
          height: res.height || null,
          duration: isVideo ? (res.duration || null) : null,
          poster: isVideo ? (posterMap.get(res.public_id) || buildVideoPosterUrl(res.public_id)) : '',
          order: order++,
        });
        summary.uploaded += 1;
      } catch (err) {
        summary.failed += 1;
        summary.errors.push(`${res.public_id}: ${err.message}`);
      }
    }
  }

  return summary;
}

async function ensureProducts() {
  const kilnPhotos = await MediaItem.find({ category: 'kiln', resourceType: 'image' })
    .sort({ order: 1, publicId: 1 })
    .lean();

  const byId = new Map(kilnPhotos.map((m) => [m.publicId, { url: m.url, publicId: m.publicId }]));
  const pickImgs = (preferredIds, fallbackSlice) => {
    const picked = preferredIds.map((id) => byId.get(id)).filter(Boolean);
    if (picked.length > 0) return picked;
    return kilnPhotos.slice(fallbackSlice[0], fallbackSlice[1]).map((m) => ({ url: m.url, publicId: m.publicId }));
  };

  // kiln-05, kiln-08, kiln-06, kiln-07 are sharp brick-stack shots without workers
  const awwalImgs = pickImgs(['kiln-05', 'kiln-08'], [0, 2]);
  const doemImgs = pickImgs(['kiln-06', 'kiln-07'], [2, 4]);
  const fallbackImgs = awwalImgs.length ? awwalImgs : [];

  const defaultsByGrade = {
    awwal: {
      name: 'Awwal Red Brick',
      nameUr: 'اول سرخ اینٹ',
      description: 'First-class machine-made red brick with crisp edges and even firing for primary load-bearing and exterior walls.',
      descriptionUr: 'صاف کناروں اور یکساں پکائی کے ساتھ مشین سے بنی اول درجے کی سرخ اینٹ، بنیادی اور بیرونی مضبوط دیواروں کے لیے موزوں۔',
      images: awwalImgs,
    },
    doem: {
      name: 'Doem Red Brick',
      nameUr: 'دوم سرخ اینٹ',
      description: 'Economical machine-moulded red brick with uniform dimensions, ideal for boundary walls, partitions, and non-load-bearing masonry.',
      descriptionUr: 'یکساں سائز کے ساتھ مشین سے بنی معاشی دوم درجے کی سرخ اینٹ، باؤنڈری وال، پارٹیشن اور عام چنائی کے لیے بہترین۔',
      images: doemImgs.length ? doemImgs : fallbackImgs,
    },
  };

  const count = await Product.countDocuments();
  if (count === 0) {
    await Product.create([
      {
        ...defaultsByGrade.awwal,
        grade: 'awwal',
        sizeText: '',
        minPrice: null,
        maxPrice: null,
        visible: true,
        order: 1,
      },
      {
        ...defaultsByGrade.doem,
        grade: 'doem',
        sizeText: '',
        minPrice: null,
        maxPrice: null,
        visible: true,
        order: 2,
      },
    ]);
    console.log('Products: created 2 default products (Awwal Red Brick, Doem Red Brick).');
    return;
  }

  // Idempotently upgrade legacy placeholder titles, duplicate descriptions, missing Urdu fields, or worker-in-frame kiln-01..04 defaults
  const LEGACY_DESC = 'Machine-made red brick, uniform size and shape, straight from our kiln.';
  const LEGACY_NAMES = new Set([
    'Awwal (First class) red brick',
    'Doem (Second class) red brick',
    'Awwal (First Class) Machine-Made Brick',
    'Doem (Second Class) Machine-Made Brick',
  ]);
  const WORKER_IMAGE_IDS = new Set(['kiln-01', 'kiln-02', 'kiln-03', 'kiln-04']);

  const existingProducts = await Product.find().sort({ order: 1 });
  let updatedCount = 0;
  for (const prod of existingProducts) {
    const def = defaultsByGrade[prod.grade];
    if (!def) continue;
    let changed = false;

    if (LEGACY_NAMES.has(String(prod.name || '').trim())) {
      prod.name = def.name;
      changed = true;
    }
    if (!prod.nameUr || !prod.nameUr.trim()) {
      prod.nameUr = def.nameUr;
      changed = true;
    }
    if (!prod.description || prod.description.trim() === LEGACY_DESC) {
      prod.description = def.description;
      changed = true;
    }
    if (!prod.descriptionUr || !prod.descriptionUr.trim()) {
      prod.descriptionUr = def.descriptionUr;
      changed = true;
    }
    const imgIds = Array.isArray(prod.images) ? prod.images.map((i) => i && i.publicId).filter(Boolean) : [];
    const onlyLegacyWorkerImgs = imgIds.length > 0 && imgIds.every((id) => WORKER_IMAGE_IDS.has(id));
    if ((imgIds.length === 0 || onlyLegacyWorkerImgs) && def.images.length > 0) {
      prod.images = def.images;
      changed = true;
    }

    if (changed) {
      await prod.save();
      updatedCount += 1;
    }
  }
  console.log(`Products: ${updatedCount ? `migrated ${updatedCount} existing product(s)` : `skipped (${count} already exist)`}.`);
}

async function runSeed() {
  await connectDB();

  await ensureAdmin();
  await ensureSettings();
  await ensureRates();

  const manifestPath = path.resolve(__dirname, '../media/media-manifest.json');
  let mediaSummary;
  if (fs.existsSync(manifestPath)) {
    console.log('Media: seeding from local /media/media-manifest.json...');
    mediaSummary = await seedFromLocalManifest(manifestPath);
  } else {
    console.log('Media: /media/media-manifest.json not found locally; syncing idempotently from Cloudinary bricks/* folders...');
    mediaSummary = await seedFromExistingCloudinary();
  }

  await ensureProducts();

  console.log('\n--- Seed Summary ---');
  console.log(`Media uploaded/synced: ${mediaSummary.uploaded}`);
  console.log(`Media skipped:         ${mediaSummary.skipped}`);
  console.log(`Media failed:          ${mediaSummary.failed}`);
  if (mediaSummary.errors.length > 0) {
    console.log('Errors:');
    for (const msg of mediaSummary.errors) {
      console.log(`  - ${msg}`);
    }
  }

  await mongoose.disconnect();
}

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
