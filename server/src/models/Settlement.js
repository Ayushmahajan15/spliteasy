const mongoose = require('mongoose');

const settlementSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      validate: {
        validator(to) {
          return !to.equals(this.from);
        },
        message: 'The payer and receiver must be different people',
      },
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be a whole number of paise',
      },
    },
    // Who recorded the payment: either the payer or the receiver.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc) => ({
        id: doc.id,
        group: doc.group,
        from: doc.from,
        to: doc.to,
        amount: doc.amount,
        createdBy: doc.createdBy,
        createdAt: doc.createdAt,
      }),
    },
  }
);

// Matches the history query: one group's payments, newest first.
settlementSchema.index({ group: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model('Settlement', settlementSchema);
