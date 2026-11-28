const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const leaderboardService = require('../services/leaderboardService');

router.use(protect);

// GET /api/leaderboard?period=daily|weekly|monthly|global&courseId=all&subjectId=all&search=&page=1&limit=20
router.get('/', async (req, res) => {
  try {
    const data = await leaderboardService.getLeaderboard(req.user.id, req.query);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/leaderboard/my-rankings
router.get('/my-rankings', async (req, res) => {
  try {
    const data = await leaderboardService.getMyRankingsProfile(req.user.id);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
