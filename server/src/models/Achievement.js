const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: [true, 'Achievement ID is required'],
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Achievement title is required'],
      trim: true,
      maxlength: [300, 'Title cannot exceed 300 characters'],
    },
    category: {
      type: String,
      required: [true, 'Achievement category is required'],
      trim: true,
      index: true,
    },
    date: {
      type: String,
      trim: true,
      default: '',
    },
    year: {
      type: Number,
      required: [true, 'Achievement year is required'],
      index: true,
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    summary: {
      type: String,
      required: [true, 'Achievement summary is required'],
      trim: true,
      maxlength: [1000, 'Summary cannot exceed 1000 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    recipient: {
      type: String,
      trim: true,
      default: '',
    },
    metric: {
      type: String,
      trim: true,
      default: '',
    },
    proofUrl: {
      type: String,
      trim: true,
      default: '',
    },
    featured: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Clean JSON serialization
achievementSchema.methods.toJSON = function () {
  const obj = this.toObject();
  if (obj.id === undefined && obj._id) {
    obj.id = obj._id.toString();
  }
  delete obj.__v;
  return obj;
};

const Achievement = mongoose.model('Achievement', achievementSchema);

module.exports = Achievement;
