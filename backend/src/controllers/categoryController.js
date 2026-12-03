const Category = require('../models/Category');
const Course = require('../models/Course');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');

// @desc    Lấy toàn bộ danh mục khóa học kèm số lượng khóa học
// @route   GET /api/categories
// @access  Public
const getCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find().sort({ name: 1 }).lean();

  const counts = await Course.aggregate([
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((item) => [String(item._id), item.count]));

  const data = categories.map((cat) => ({
    ...cat,
    courseCount: countMap.get(String(cat._id)) || 0,
  }));

  res.json({
    success: true,
    data,
  });
});

// @desc    Tạo danh mục khóa học mới
// @route   POST /api/categories
// @access  Private (Admin)
const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    throw new ApiError(400, 'Vui lòng nhập tên danh mục.');
  }

  const category = await Category.create({
    name: name.trim(),
    description: description || '',
  });

  await logAudit({
    actor: req.user,
    action: 'CATEGORY_CREATE',
    targetType: 'Category',
    targetName: category.name,
    details: 'Tạo danh mục khóa học mới.',
  });

  res.status(201).json({
    success: true,
    message: 'Đã tạo danh mục khóa học mới.',
    data: { ...category.toObject(), courseCount: 0 },
  });
});

// @desc    Cập nhật danh mục khóa học
// @route   PUT /api/categories/:id
// @access  Private (Admin)
const updateCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Không tìm thấy danh mục khóa học.');
  }

  if (name !== undefined) category.name = name.trim();
  if (description !== undefined) category.description = description;

  await category.save();

  await logAudit({
    actor: req.user,
    action: 'CATEGORY_UPDATE',
    targetType: 'Category',
    targetName: category.name,
    details: 'Cập nhật thông tin danh mục khóa học.',
  });

  const courseCount = await Course.countDocuments({ category: category._id });

  res.json({
    success: true,
    message: 'Cập nhật danh mục thành công.',
    data: { ...category.toObject(), courseCount },
  });
});

// @desc    Xóa danh mục khóa học
// @route   DELETE /api/categories/:id
// @access  Private (Admin)
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Không tìm thấy danh mục khóa học.');
  }

  const courseCount = await Course.countDocuments({ category: category._id });
  if (courseCount > 0) {
    throw new ApiError(
      400,
      `Không thể xóa danh mục "${category.name}" vì đang có ${courseCount} khóa học thuộc danh mục này.`
    );
  }

  await category.deleteOne();

  await logAudit({
    actor: req.user,
    action: 'CATEGORY_DELETE',
    targetType: 'Category',
    targetName: category.name,
    details: 'Xóa danh mục khóa học.',
  });

  res.json({
    success: true,
    message: 'Đã xóa danh mục khóa học.',
  });
});

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
