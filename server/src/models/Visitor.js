const mongoose = require('mongoose');

const visitorSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.Mixed, // Supports numeric (1, 2) or string IDs
      required: [true, 'Visitor ID is required'],
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Visitor name is required'],
      trim: true,
      index: true,
    },
    role: {
      type: String,
      trim: true,
      default: '',
    },
    designation: {
      type: String,
      trim: true,
      default: '',
    },
    organization: {
      type: String,
      required: [true, 'Organization is required'],
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    date: {
      type: String,
      trim: true,
      default: '',
    },
    visitDate: {
      type: String,
      trim: true,
      default: '',
    },
    displayDate: {
      type: String,
      trim: true,
      default: '',
    },
    year: {
      type: mongoose.Schema.Types.Mixed, // Supports string '2026' or number 2026
      required: [true, 'Year is required'],
      index: true,
    },
    location: {
      type: String,
      trim: true,
      default: 'AI Lab, SIET Campus',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    images: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    contribution: {
      type: String,
      trim: true,
      default: '',
    },
    message: {
      type: String,
      trim: true,
      default: '',
    },
    event: {
      type: String,
      trim: true,
      default: '',
    },
    topics: {
      type: [String],
      default: [],
      index: true,
    },
    achievements: {
      type: [String],
      default: [],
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

// Pre-save synchronization for alias fields
visitorSchema.pre('save', function (next) {
  if (this.role && !this.designation) this.designation = this.role;
  if (this.designation && !this.role) this.role = this.designation;
  if (this.date && !this.visitDate) this.visitDate = this.date;
  if (this.visitDate && !this.date) this.date = this.visitDate;
  if (this.contribution && !this.message) this.message = this.contribution;
  if (this.message && !this.contribution) this.contribution = this.message;
  if (this.image && (!this.images || this.images.length === 0)) {
    this.images = [this.image];
  }
  next();
});

// Clean JSON serialization
visitorSchema.methods.toJSON = function () {
  const obj = this.toObject();
  if (obj.id === undefined && obj._id) {
    obj.id = obj._id.toString();
  }
  delete obj.__v;
  return obj;
};

const Visitor = mongoose.model('Visitor', visitorSchema);

module.exports = Visitor;
