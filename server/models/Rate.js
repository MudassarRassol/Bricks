const mongoose = require('mongoose');

const rateSchema = new mongoose.Schema({
  grade: {
    type: String,
    enum: ['awwal', 'doem'],
    required: true,
    unique: true,
  },
  label: {
    type: String,
    required: true,
    trim: true,
  },
  minPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  maxPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Rate', rateSchema);
