const mongoose = require('mongoose');

const toSlug = (str) =>
  str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Vui lòng nhập tên danh mục.'],
      unique: true,
      trim: true,
      maxlength: [100, 'Tên danh mục tối đa 100 ký tự.'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: [300, 'Mô tả danh mục tối đa 300 ký tự.'],
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.pre('validate', function () {
  if (this.name && (!this.slug || this.isModified('name'))) {
    this.slug = toSlug(this.name);
  }
});

module.exports = mongoose.model('Category', categorySchema);
