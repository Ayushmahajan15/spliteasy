const mongoose = require('mongoose');
const { MAX_EXPENSE_AMOUNT, MAX_EXPENSE_MESSAGE } = require('../utils/money');

const wholePaise = {
  validator: Number.isSafeInteger,
  message: '{PATH} must be a whole number of paise',
};

const splitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // 0 is possible when an equal split has more people than paise.
    share: { type: Number, required: true, min: 0, validate: wholePaise },
  },
  { _id: false }
);

function addsUpToAmount(splits) {
  const total = splits.reduce((sum, split) => sum + split.share, 0);
  return splits.length > 0 && total === this.amount;
}

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    description: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    amount: {
      type: Number,
      required: true,
      min: 1,
      max: [MAX_EXPENSE_AMOUNT, MAX_EXPENSE_MESSAGE],
      validate: wholePaise,
    },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    splitType: { type: String, required: true, enum: ['equal', 'custom'] },
    // Embedded, because splits are always read with their expense and mean nothing without it.
    splits: {
      type: [splitSchema],
      validate: { validator: addsUpToAmount, message: 'Shares must add up to the total amount' },
    },
    // Who recorded the expense, which can be a different person from who paid.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc) => ({
        id: doc.id,
        group: doc.group,
        description: doc.description,
        amount: doc.amount,
        paidBy: doc.paidBy,
        splitType: doc.splitType,
        splits: doc.splits.map(({ user, share }) => ({ user, share })),
        createdBy: doc.createdBy,
        createdAt: doc.createdAt,
      }),
    },
  }
);

// Matches the list query: one group's expenses, newest first.
expenseSchema.index({ group: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
