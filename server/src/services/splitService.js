const AppError = require('../utils/AppError');

// All amounts and shares are whole paise, so adding them up is always exact.

function checkNoRepeats(userIds) {
  if (new Set(userIds).size !== userIds.length) {
    throw new AppError('Each person can appear only once in a split', 400);
  }
}

function splitEqually(amount, participants) {
  checkNoRepeats(participants);

  const base = Math.floor(amount / participants.length);
  const remainder = amount % participants.length;

  // The remainder is always smaller than the number of people, so giving
  // 1 extra paisa to the first few uses it up exactly.
  return participants.map((user, index) => ({
    user,
    share: index < remainder ? base + 1 : base,
  }));
}

function splitCustom(amount, splits) {
  checkNoRepeats(splits.map((split) => split.user));

  if (!splits.every((split) => Number.isInteger(split.share) && split.share > 0)) {
    throw new AppError('Every share must be a whole number of paise above 0', 400);
  }

  const total = splits.reduce((sum, split) => sum + split.share, 0);
  if (total !== amount) {
    throw new AppError('Shares must add up to the total amount', 400);
  }

  return splits.map(({ user, share }) => ({ user, share }));
}

module.exports = { splitEqually, splitCustom };
