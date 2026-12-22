const express = require('express');
const { addSettlement, listSettlements } = require('../controllers/settlementController');
const auth = require('../middleware/auth');
const groupMember = require('../middleware/groupMember');
const validate = require('../middleware/validate');
const { addSettlementRules } = require('../validators/settlementValidators');

const router = express.Router({ mergeParams: true });

// Every settlement route is only for logged-in members of the group.
router.use(auth, groupMember);

router.get('/', listSettlements);
router.post('/', addSettlementRules, validate, addSettlement);

module.exports = router;
