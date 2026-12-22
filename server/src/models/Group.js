const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Indexed because every dashboard load searches for groups by member.
    members: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc) => ({
        id: doc.id,
        name: doc.name,
        createdBy: doc.createdBy,
        members: doc.members,
        createdAt: doc.createdAt,
      }),
    },
  }
);

module.exports = mongoose.model('Group', groupSchema);
