const mongoose = require('mongoose');
const {
  APPROVED_CATEGORIES,
  APPROVED_DIFFICULTIES,
} = require('./AssessmentQuestion');

const APPROVED_ATTEMPT_DIFFICULTIES = [...APPROVED_DIFFICULTIES, 'mixed'];
const APPROVED_ATTEMPT_STATUSES = ['in-progress', 'completed'];
const APPROVED_PROFICIENCY_LEVELS = ['Beginner', 'Proficient', 'Expert'];

/**
 * Resolve sibling fields consistently across both Document validation (`.save()`, `.validate()`)
 * and Query update validation (`findOneAndUpdate` with `{ runValidators: true }`).
 *
 * Note: Multi-document state transitions (e.g., blocking `completed -> in-progress` or
 * preventing double submission) and assigning `user` strictly from `req.user._id` are enforced
 * in the Checkpoint 5-6 service/controller layer.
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

const attemptQuestionSnapshotSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AssessmentQuestion',
      required: [true, 'Question reference is required'],
    },
    promptSnapshot: {
      type: String,
      required: [true, 'Question prompt snapshot is required'],
      trim: true,
      maxlength: [1000, 'Prompt snapshot cannot exceed 1000 characters'],
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Prompt snapshot cannot be empty',
      },
    },
    optionsSnapshot: {
      type: [String],
      required: [true, 'Options snapshot is required'],
      validate: [
        {
          validator: function (opts) {
            if (!Array.isArray(opts) || opts.length < 2) return false;
            return opts.every((opt) => typeof opt === 'string' && opt.trim().length > 0);
          },
          message: 'optionsSnapshot must contain at least 2 non-empty option strings',
        },
      ],
    },
    topicSnapshot: {
      type: String,
      required: [true, 'Topic snapshot is required'],
      trim: true,
      maxlength: [120, 'Topic snapshot cannot exceed 120 characters'],
      validate: {
        validator: function (v) {
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Topic snapshot cannot be empty',
      },
    },
    difficultySnapshot: {
      type: String,
      required: [true, 'Question difficulty snapshot is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_DIFFICULTIES,
        message: '{VALUE} is not a valid question difficulty (must be easy, medium, or hard)',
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
        message: 'Question marks must be a finite positive number greater than zero',
      },
    },
    selectedOptionIndex: {
      type: Number,
      default: null,
      validate: {
        validator: function (val) {
          if (val === null || val === undefined) return true;
          if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) return false;
          const opts = getSiblingField(this, 'optionsSnapshot');
          if (!Array.isArray(opts) || opts.length === 0) return false;
          return val < opts.length;
        },
        message: 'selectedOptionIndex must be null or a valid integer index within optionsSnapshot',
      },
    },
    correctOptionIndex: {
      type: Number,
      default: null,
      select: false,
      validate: {
        validator: function (val) {
          if (val === null || val === undefined) return true;
          if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) return false;
          const opts = getSiblingField(this, 'optionsSnapshot');
          if (!Array.isArray(opts) || opts.length === 0) return false;
          return val < opts.length;
        },
        message: 'correctOptionIndex must be null or a valid integer index within optionsSnapshot',
      },
    },
    isCorrect: {
      type: Boolean,
      default: null,
    },
    explanation: {
      type: String,
      default: null,
      trim: true,
      maxlength: [1500, 'Explanation cannot exceed 1500 characters'],
      select: false,
      validate: {
        validator: function (v) {
          if (v === null || v === undefined) return true;
          return typeof v === 'string' && v.trim().length > 0;
        },
        message: 'Explanation cannot be blank when provided',
      },
    },
  },
  { _id: false }
);

attemptQuestionSnapshotSchema.pre('validate', function (next) {
  if (Array.isArray(this.optionsSnapshot)) {
    this.optionsSnapshot = this.optionsSnapshot.map((opt) =>
      typeof opt === 'string' ? opt.trim() : opt
    );
  }
  next();
});

const assessmentAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Authenticated user reference is required'],
    },
    category: {
      type: String,
      required: [true, 'Assessment category is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_CATEGORIES,
        message: '{VALUE} is not a supported assessment category',
      },
    },
    difficulty: {
      type: String,
      required: [true, 'Assessment difficulty mode is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_ATTEMPT_DIFFICULTIES,
        message: '{VALUE} is not a valid attempt difficulty (must be easy, medium, hard, or mixed)',
      },
    },
    status: {
      type: String,
      required: [true, 'Attempt status is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: APPROVED_ATTEMPT_STATUSES,
        message: '{VALUE} is not a valid attempt status (must be in-progress or completed)',
      },
      default: 'in-progress',
    },
    questions: {
      type: [attemptQuestionSnapshotSchema],
      required: [true, 'Attempt question snapshots are required'],
      validate: {
        validator: function (arr) {
          return Array.isArray(arr) && arr.length >= 1;
        },
        message: 'Attempt must contain at least one question snapshot',
      },
    },
    totalQuestions: {
      type: Number,
      required: [true, 'totalQuestions is required'],
      validate: [
        {
          validator: function (v) {
            return typeof v === 'number' && Number.isInteger(v) && v >= 1;
          },
          message: 'totalQuestions must be a positive integer',
        },
        {
          validator: function (v) {
            const qs = getSiblingField(this, 'questions');
            if (!Array.isArray(qs)) return true;
            return v === qs.length;
          },
          message: 'totalQuestions must equal the number of question snapshots',
        },
      ],
    },
    totalMarks: {
      type: Number,
      required: [true, 'totalMarks is required'],
      validate: [
        {
          validator: function (v) {
            return typeof v === 'number' && Number.isFinite(v) && v >= 0;
          },
          message: 'totalMarks must be a finite non-negative number',
        },
        {
          validator: function (v) {
            const qs = getSiblingField(this, 'questions');
            if (!Array.isArray(qs) || qs.length === 0) return true;
            const marksValid = qs.every((q) => q && typeof q.marks === 'number' && Number.isFinite(q.marks));
            if (!marksValid) return true;
            const sum = qs.reduce((acc, q) => acc + q.marks, 0);
            return Math.abs(v - sum) < 1e-6;
          },
          message: 'totalMarks must match the sum of question marks',
        },
      ],
    },
    earnedMarks: {
      type: Number,
      default: 0,
      validate: [
        {
          validator: function (v) {
            return typeof v === 'number' && Number.isFinite(v) && v >= 0;
          },
          message: 'earnedMarks must be a finite non-negative number',
        },
        {
          validator: function (v) {
            const total = getSiblingField(this, 'totalMarks');
            if (typeof total !== 'number' || !Number.isFinite(total)) return true;
            return v <= total + 1e-6;
          },
          message: 'earnedMarks cannot exceed totalMarks',
        },
      ],
    },
    correctCount: {
      type: Number,
      default: 0,
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isInteger(v) && v >= 0;
        },
        message: 'correctCount must be a non-negative integer',
      },
    },
    incorrectCount: {
      type: Number,
      default: 0,
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isInteger(v) && v >= 0;
        },
        message: 'incorrectCount must be a non-negative integer',
      },
    },
    unansweredCount: {
      type: Number,
      default: 0,
      validate: [
        {
          validator: function (v) {
            return typeof v === 'number' && Number.isInteger(v) && v >= 0;
          },
          message: 'unansweredCount must be a non-negative integer',
        },
        {
          validator: function (v) {
            const status = getSiblingField(this, 'status');
            if (status !== 'completed') return true;
            const correct = getSiblingField(this, 'correctCount');
            const incorrect = getSiblingField(this, 'incorrectCount');
            const total = getSiblingField(this, 'totalQuestions');
            if (
              typeof correct !== 'number' ||
              typeof incorrect !== 'number' ||
              typeof total !== 'number'
            ) {
              return true;
            }
            return correct + incorrect + v === total;
          },
          message: 'correctCount + incorrectCount + unansweredCount must equal totalQuestions when completed',
        },
      ],
    },
    scorePercentage: {
      type: Number,
      default: 0,
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
        },
        message: 'scorePercentage must be between 0 and 100',
      },
    },
    proficiencyLevel: {
      type: String,
      enum: {
        values: [...APPROVED_PROFICIENCY_LEVELS, null],
        message: '{VALUE} is not a valid proficiency level',
      },
      default: null,
      validate: {
        validator: function (v) {
          const status = getSiblingField(this, 'status');
          if (status === 'completed') {
            return typeof v === 'string' && APPROVED_PROFICIENCY_LEVELS.includes(v);
          }
          if (status === 'in-progress') {
            return v === null || v === undefined;
          }
          return true;
        },
        message: 'proficiencyLevel must be null while in-progress and set to Beginner, Proficient, or Expert when completed',
      },
    },
    startedAt: {
      type: Date,
      required: [true, 'startedAt timestamp is required'],
      default: Date.now,
      validate: {
        validator: function (d) {
          return d instanceof Date && !Number.isNaN(d.getTime());
        },
        message: 'startedAt must be a valid Date',
      },
    },
    completedAt: {
      type: Date,
      default: null,
      validate: [
        {
          validator: function (d) {
            if (d === null || d === undefined) return true;
            return d instanceof Date && !Number.isNaN(d.getTime());
          },
          message: 'completedAt must be null or a valid Date',
        },
        {
          validator: function (d) {
            const status = getSiblingField(this, 'status');
            if (status === 'completed') {
              return d instanceof Date && !Number.isNaN(d.getTime());
            }
            if (status === 'in-progress') {
              return d === null || d === undefined;
            }
            return true;
          },
          message: 'completedAt is required when completed and must be null while in-progress',
        },
        {
          validator: function (d) {
            if (!(d instanceof Date) || Number.isNaN(d.getTime())) return true;
            const started = getSiblingField(this, 'startedAt');
            if (!(started instanceof Date) || Number.isNaN(started.getTime())) return true;
            return d.getTime() >= started.getTime();
          },
          message: 'completedAt cannot be earlier than startedAt',
        },
      ],
    },
    durationSeconds: {
      type: Number,
      default: 0,
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v) && v >= 0;
        },
        message: 'durationSeconds must be a non-negative integer',
      },
    },
  },
  { timestamps: true }
);

// Compound indexes for user-isolated history, analytics, and category-filtered queries
assessmentAttemptSchema.index({ user: 1, createdAt: -1 });
assessmentAttemptSchema.index({ user: 1, status: 1, completedAt: -1 });
assessmentAttemptSchema.index({ user: 1, category: 1, status: 1 });

const AssessmentAttempt = mongoose.model('AssessmentAttempt', assessmentAttemptSchema);

module.exports = AssessmentAttempt;
module.exports.APPROVED_ATTEMPT_DIFFICULTIES = APPROVED_ATTEMPT_DIFFICULTIES;
module.exports.APPROVED_ATTEMPT_STATUSES = APPROVED_ATTEMPT_STATUSES;
module.exports.APPROVED_PROFICIENCY_LEVELS = APPROVED_PROFICIENCY_LEVELS;
