const mongoose = require('mongoose');

const mediaItemSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true,
    trim: true,
  },
  publicId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  resourceType: {
    type: String,
    enum: ['image', 'video'],
    required: true,
    default: 'image',
  },
  category: {
    type: String,
    enum: ['kiln', 'trucks', 'loading', 'size-check', 'videos', 'gallery', 'products'],
    required: true,
    default: 'kiln',
  },
  caption: {
    type: String,
    trim: true,
    default: '',
  },
  captionUr: {
    type: String,
    trim: true,
    default: '',
  },
  width: {
    type: Number,
    default: null,
  },
  height: {
    type: Number,
    default: null,
  },
  duration: {
    type: Number,
    default: null,
  },
  poster: {
    type: String,
    trim: true,
    default: '',
  },
  order: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

mediaItemSchema.index({ category: 1, order: 1 });

module.exports = mongoose.model('MediaItem', mediaItemSchema);
