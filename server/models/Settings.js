const mongoose = require('mongoose');

const statsItemSchema = new mongoose.Schema({
  number: { type: String, trim: true, default: '' },
  label: { type: String, trim: true, default: '' },
  labelUr: { type: String, trim: true, default: '' },
}, { _id: false });

const serviceCitySchema = new mongoose.Schema({
  name: { type: String, trim: true, default: '', maxlength: 80 },
  nameUr: { type: String, trim: true, default: '', maxlength: 100 },
}, { _id: false });

const DEFAULT_BUSINESS_NAME = 'MaaShaaAllah Bricks Company';
const DEFAULT_BUSINESS_NAME_UR = 'ماشاءاللہ برکس کمپنی';

const DEFAULT_SERVICE_CITIES = [
  { name: 'Lahore', nameUr: 'لاہور' },
  { name: 'Faisalabad', nameUr: 'فیصل آباد' },
  { name: 'Sargodha', nameUr: 'سرگودھا' },
  { name: 'Sialkot', nameUr: 'سیالکوٹ' },
  { name: 'Gujrat', nameUr: 'گجرات' },
  { name: 'Gujranwala', nameUr: 'گوجرانوالہ' },
  { name: 'Pindi Bhattian', nameUr: 'پنڈی بھٹیاں' },
  { name: 'Kasur', nameUr: 'قصور' },
  { name: 'Sheikhupura', nameUr: 'شیخوپورہ' },
  { name: 'Okara', nameUr: 'اوکاڑہ' },
  { name: 'Sahiwal', nameUr: 'ساہیوال' },
  { name: 'Muridke', nameUr: 'مریدکے' },
  { name: 'Pattoki', nameUr: 'پتوکی' },
];

const settingsSchema = new mongoose.Schema({
  key: {
    type: String,
    unique: true,
    default: 'singleton',
  },
  businessName: {
    type: String,
    trim: true,
    default: DEFAULT_BUSINESS_NAME,
  },
  businessName_ur: {
    type: String,
    trim: true,
    default: DEFAULT_BUSINESS_NAME_UR,
  },
  tagline: {
    type: String,
    trim: true,
    default: 'Machine-made red bricks from Lahore, Punjab.',
  },
  tagline_ur: {
    type: String,
    trim: true,
    default: 'لاہور، پنجاب کی مشین سے بنی سرخ اینٹیں۔',
  },
  heroTitle: {
    type: String,
    trim: true,
    default: 'Strong, uniform red bricks for every build.',
  },
  heroTitle_ur: {
    type: String,
    trim: true,
    default: 'ہر تعمیر کے لیے مضبوط، یکساں سرخ اینٹیں۔',
  },
  heroSubtitle: {
    type: String,
    trim: true,
    default: 'Machine-made Awwal and Doem bricks, straight from our kiln in Lahore. Check today’s rate and order on WhatsApp.',
  },
  heroSubtitle_ur: {
    type: String,
    trim: true,
    default: 'مشین سے بنی اول اور دوم اینٹیں، لاہور میں ہمارے بھٹے سے براہِ راست۔ آج کا ریٹ دیکھیں اور واٹس ایپ پر آرڈر کریں۔',
  },
  aboutText: {
    type: String,
    trim: true,
    default: 'We are a red brick kiln (bhatta) in Lahore, Punjab. We make machine-made bricks, sun-dry them, fire them in our kiln, and grade them into Awwal (first class) and Doem (second class). Clay preparation, machine moulding, drying, firing and grading are done at our own kiln so size and shape stay consistent order to order.',
  },
  aboutText_ur: {
    type: String,
    trim: true,
    default: 'ہم لاہور، پنجاب میں سرخ اینٹوں کا بھٹہ ہیں۔ ہم مشین سے اینٹیں تیار کرتے ہیں، دھوپ میں خشک کرتے ہیں، بھٹے میں پکاتے ہیں اور اول اور دوم گریڈ میں تقسیم کرتے ہیں۔ مٹی کی تیاری، مشین مولڈنگ، سکھائی، پکائی اور گریڈنگ ہمارے اپنے بھٹے پر ہوتی ہے۔',
  },
  phone1: {
    type: String,
    trim: true,
    default: '0340-7083883',
  },
  phone2: {
    type: String,
    trim: true,
    default: '+92 319 3556293',
  },
  whatsapp1: {
    type: String,
    trim: true,
    default: '923407083883',
  },
  whatsapp2: {
    type: String,
    trim: true,
    default: '923193556293',
  },
  address: {
    type: String,
    trim: true,
    default: 'Lahore, Punjab, Pakistan',
  },
  mapLink: {
    type: String,
    trim: true,
    default: 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16',
  },
  mapEmbedUrl: {
    type: String,
    trim: true,
    default: '',
  },
  brickLength: {
    type: Number,
    default: 9,
  },
  brickWidth: {
    type: Number,
    default: 4.5,
  },
  brickHeight: {
    type: Number,
    default: 3,
  },
  trolleySize: {
    type: Number,
    default: 12000,
  },
  deliveryNote: {
    type: String,
    trim: true,
    default: '',
  },
  logoUrl: {
    type: String,
    trim: true,
    default: '/assets/aistudio/logo_4486b9d7.png',
  },
  facebook: {
    type: String,
    trim: true,
    default: '',
  },
  instagram: {
    type: String,
    trim: true,
    default: '',
  },
  youtube: {
    type: String,
    trim: true,
    default: '',
  },
  openingHours: {
    type: String,
    trim: true,
    default: '',
  },
  geoLat: {
    type: Number,
    default: null,
  },
  geoLng: {
    type: Number,
    default: null,
  },
  statsItems: {
    type: [statsItemSchema],
    validate: {
      validator(arr) {
        return !arr || arr.length <= 4;
      },
      message: 'statsItems cannot exceed 4 items.',
    },
    default: () => [
      { number: '12,000', label: 'Bricks per trolley', labelUr: 'فی ٹرالا اینٹیں' },
      { number: 'Machine-made', label: 'Uniform size', labelUr: 'مشین سے بنی، یکساں سائز' },
      { number: '2', label: 'Grades: Awwal and Doem', labelUr: 'گریڈز: اول اور دوم' },
      { number: 'Call & WhatsApp', label: 'Quick order support', labelUr: 'کال اور واٹس ایپ سپورٹ' },
    ],
  },
  serviceCities: {
    type: [serviceCitySchema],
    validate: {
      validator(arr) {
        return !arr || arr.length <= 50;
      },
      message: 'serviceCities cannot exceed 50 items.',
    },
    default: () => DEFAULT_SERVICE_CITIES.map((c) => ({ ...c })),
  },
  animationsEnabled: {
    type: Boolean,
    default: true,
  },
}, { timestamps: true });

const Settings = mongoose.model('Settings', settingsSchema);
Settings.DEFAULT_BUSINESS_NAME = DEFAULT_BUSINESS_NAME;
Settings.DEFAULT_BUSINESS_NAME_UR = DEFAULT_BUSINESS_NAME_UR;
Settings.DEFAULT_SERVICE_CITIES = DEFAULT_SERVICE_CITIES;

module.exports = Settings;
