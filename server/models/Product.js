const mongoose = require('mongoose');

const productImageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  publicId: { type: String, required: true, trim: true },
}, { _id: false });

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  nameUr: {
    type: String,
    trim: true,
    default: '',
  },
  grade: {
    type: String,
    enum: ['awwal', 'doem', 'other'],
    default: 'awwal',
  },
  description: {
    type: String,
    trim: true,
    default: '',
  },
  descriptionUr: {
    type: String,
    trim: true,
    default: '',
  },
  sizeText: {
    type: String,
    trim: true,
    default: '',
  },
  minPrice: {
    type: Number,
    default: null,
  },
  maxPrice: {
    type: Number,
    default: null,
  },
  images: {
    type: [productImageSchema],
    default: [],
  },
  visible: {
    type: Boolean,
    default: true,
  },
  order: {
    type: Number,
    default: 0,
  },
}, { timestamps: true });

productSchema.index({ visible: 1, order: 1 });

module.exports = mongoose.model('Product', productSchema);
