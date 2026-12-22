const Group = require('../models/Group');
const User = require('../models/User');
const AppError = require('../utils/AppError');

async function createGroup(req, res) {
  const group = await Group.create({
    name: req.body.name,
    createdBy: req.user.id,
    members: [req.user.id],
  });

  // populate replaces the stored user IDs with the users themselves.
  await group.populate('members');
  res.status(201).json({ group });
}

async function listGroups(req, res) {
  const groups = await Group.find({ members: req.user.id })
    .sort({ createdAt: -1 })
    .populate('members');

  res.json({ groups });
}

async function getGroup(req, res) {
  await req.group.populate('members');
  res.json({ group: req.group });
}

async function addMember(req, res) {
  if (!req.group.createdBy.equals(req.user.id)) {
    throw new AppError('Only the group creator can add members', 403);
  }

  const newMember = await User.findOne({ email: req.body.email });
  if (!newMember) {
    throw new AppError('No account found with this email', 404);
  }

  // Checking and adding in one database step means that two requests at the
  // same moment cannot add the same person twice.
  const group = await Group.findOneAndUpdate(
    { _id: req.group.id, members: { $ne: newMember.id } },
    { $push: { members: newMember.id } },
    { returnDocument: 'after' }
  ).populate('members');

  if (!group) {
    throw new AppError('This person is already in the group', 409);
  }

  res.json({ group });
}

module.exports = { createGroup, listGroups, getGroup, addMember };
