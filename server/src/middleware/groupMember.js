const mongoose = require('mongoose');
const Group = require('../models/Group');
const AppError = require('../utils/AppError');

// Runs after auth. Loads the group from the URL into req.group, but only for its members.
async function groupMember(req, res, next) {
  const { groupId } = req.params;

  if (!mongoose.isObjectIdOrHexString(groupId)) {
    throw new AppError('Invalid group ID', 400);
  }

  const group = await Group.findById(groupId);

  if (!group) {
    throw new AppError('Group not found', 404);
  }

  if (!group.members.some((memberId) => memberId.equals(req.user.id))) {
    throw new AppError('You are not a member of this group', 403);
  }

  req.group = group;
  next();
}

module.exports = groupMember;
