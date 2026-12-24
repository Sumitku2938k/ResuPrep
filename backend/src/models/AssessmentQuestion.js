const mongoose = require('mongoose');

const APPROVED_CATEGORIES = [
  'python',
  'machine-learning',
  'sql',
  'web-development',
  'communication',
  'javascript',
  'react',
  'nodejs',
];

const APPROVED_DIFFICULTIES = ['easy', 'medium', 'hard'];

const APPROVED_QUESTION_TYPES = ['mcq-single', 'mcq-multiple', 'true-false'];

/**
 * Helper to resolve a sibling field value cleanly during both
 * Document validation (`.save()` / `.validate()`) and Query updates (`findOneAndUpdate`).
 */
function getSiblingField(ctx, field) {
  if (ctx && typeof ctx.getUpdate === 'function') {
    const update = ctx.getUpdate() || {};
    if (update.$set && update.$set[field] !== undefined) {
      return update.$set[field];
    }
    return update[field];
  }
  return ctx ? ctx[field] : undefined;
}

const assessmentQuestionSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: [true, 'Question slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, 'Slug cannot exceed 120 characters'],
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Slug cannot be empty',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_CATEGORIES,
        message: '{VALUE} is not a supported assessment category',
      },
    },
    difficulty: {
      type: String,
      required: [true, 'Difficulty is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_DIFFICULTIES,
        message: '{VALUE} is not a valid difficulty (must be easy, medium, or hard)',
      },
    },
    questionType: {
      type: String,
      required: [true, 'Question type is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_QUESTION_TYPES,
        message: '{VALUE} is not a supported question type',
      },
      default: 'mcq-single',
    },
    prompt: {
      type: String,
      required: [true, 'Question prompt is required'],
      trim: true,
      maxlength: [1000, 'Question prompt cannot exceed 1000 characters'],
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Question prompt cannot be empty',
      },
    },
    options: {
      type: [String],
      required: [true, 'Question options are required'],
      validate: [
        {
          validator: function (opts) {
            if (!Array.isArray(opts) || opts.length === 0) return false;
            return opts.every((opt) => typeof opt === 'string' && opt.trim().length > 0);
          },
          message: 'All options must be non-empty strings',
        },
        {
          validator: function (opts) {
            if (!Array.isArray(opts)) return false;
            const qType = getSiblingField(this, 'questionType') || 'mcq-single';
            if (qType === 'mcq-single') return opts.length === 4;
            if (qType === 'true-false') return opts.length === 2;
            if (qType === 'mcq-multiple') return opts.length >= 2 && opts.length <= 6;
            return false;
          },
          message: 'mcq-single questions must have exactly 4 options',
        },
      ],
    },
    correctOptionIndex: {
      type: Number,
      select: false,
      required: [
        function () {
          const qType = getSiblingField(this, 'questionType') || 'mcq-single';
          return qType === 'mcq-single' || qType === 'true-false';
        },
        'Correct option index is required for single-answer questions',
      ],
      validate: [
        {
          validator: function (val) {
            const qType = getSiblingField(this, 'questionType') || 'mcq-single';
            if (qType === 'mcq-multiple' && (val === undefined || val === null)) {
              return true;
            }
            return typeof val === 'number' && Number.isInteger(val) && val >= 0;
          },
          message: 'Correct option index must be a non-negative integer',
        },
        {
          validator: function (val) {
            const qType = getSiblingField(this, 'questionType') || 'mcq-single';
            if (qType === 'mcq-multiple' && (val === undefined || val === null)) {
              return true;
            }
            const opts = getSiblingField(this, 'options');
            if (!Array.isArray(opts) || opts.length === 0) return false;
            return typeof val === 'number' && val >= 0 && val < opts.length;
          },
          message: 'Correct option index must be within the options array bounds',
        },
      ],
    },
    correctOptionIndexes: {
      type: [Number],
      default: undefined,
      select: false,
      validate: {
        validator: function (vals) {
          if (vals === undefined || vals === null) return true;
          if (!Array.isArray(vals) || vals.length === 0) return false;
          const opts = getSiblingField(this, 'options');
          if (!Array.isArray(opts) || opts.length === 0) return false;
          return vals.every(
            (idx) => typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < opts.length
          );
        },
        message: 'correctOptionIndexes must contain valid option array indexes',
      },
    },
    explanation: {
      type: String,
      required: [true, 'Explanation is required'],
      trim: true,
      maxlength: [1500, 'Explanation cannot exceed 1500 characters'],
      select: false,
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Explanation cannot be empty',
      },
    },
    topic: {
      type: String,
      required: [true, 'Question topic is required'],
      trim: true,
      maxlength: [120, 'Topic cannot exceed 120 characters'],
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Topic cannot be empty',
      },
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          if (!Array.isArray(arr)) return false;
          return arr.every((t) => typeof t === 'string' && t.trim().length > 0);
        },
        message: 'Tags must not contain empty strings',
      },
    },
    marks: {
      type: Number,
      required: [true, 'Question marks are required'],
      default: 1,
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isFinite(v) && v > 0;
        },
        message: 'Marks must be a finite positive number greater than zero',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Normalize options and tags prior to validation
assessmentQuestionSchema.pre('validate', function (next) {
  if (Array.isArray(this.options)) {
    this.options = this.options.map((opt) => (typeof opt === 'string' ? opt.trim() : opt));
  }
  if (Array.isArray(this.tags)) {
    this.tags = this.tags.map((t) => (typeof t === 'string' ? t.trim().toLowerCase() : t));
  }
  next();
});

// Indexes (unique slug index is already declared on the `slug` path)
assessmentQuestionSchema.index({ category: 1, difficulty: 1, questionType: 1, isActive: 1 });
assessmentQuestionSchema.index({ isActive: 1 });

const AssessmentQuestion = mongoose.model('AssessmentQuestion', assessmentQuestionSchema);

module.exports = AssessmentQuestion;
module.exports.APPROVED_CATEGORIES = APPROVED_CATEGORIES;
module.exports.APPROVED_DIFFICULTIES = APPROVED_DIFFICULTIES;
module.exports.APPROVED_QUESTION_TYPES = APPROVED_QUESTION_TYPES;
