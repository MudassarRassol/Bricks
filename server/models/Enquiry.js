const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
    maxlength: 30,
  },
  city: {
    type: String,
    trim: true,
    default: '',
    maxlength: 80,
  },
  quantity: {
    type: String,
    trim: true,
    default: '',
    maxlength: 60,
  },
  grade: {
    type: String,
    enum: ['awwal', 'doem', 'both', 'other'],
    default: 'awwal',
  },
  message: {
    type: String,
    trim: true,
    default: '',
    maxlength: 1000,
  },
  status: {
    type: String,
    enum: ['new', 'done'],
    default: 'new',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

enquirySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Enquiry', enquirySchema);
