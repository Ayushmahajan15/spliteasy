const express = require('express');
const {
  createGroup,
  listGroups,
  getGroup,
  addMember,
} = require('../controllers/groupController');
const auth = require('../middleware/auth');
const groupMember = require('../middleware/groupMember');
const validate = require('../middleware/validate');
const { createGroupRules, addMemberRules } = require('../validators/groupValidators');

const router = express.Router();

// Every group route needs a logged-in user.
router.use(auth);

router.get('/', listGroups);
router.post('/', createGroupRules, validate, createGroup);
router.get('/:groupId', groupMember, getGroup);
router.post('/:groupId/members', groupMember, addMemberRules, validate, addMember);

module.exports = router;
