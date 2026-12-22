const express = require('express');
const { getBalances } = require('../controllers/balanceController');
const auth = require('../middleware/auth');
const groupMember = require('../middleware/groupMember');

const router = express.Router({ mergeParams: true });

router.get('/', auth, groupMember, getBalances);

module.exports = router;
