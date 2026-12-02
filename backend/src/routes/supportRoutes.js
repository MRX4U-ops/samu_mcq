const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.use(protect);

// --- USER ROUTES ---
router.post('/ticket', supportController.createTicket);
router.get('/my-tickets', supportController.getMyTickets);
router.get('/ticket/:id', supportController.getTicketById);

// --- ADMIN ROUTES ---
router.get('/admin/all', adminOnly, supportController.getAdminTickets);
router.patch('/admin/status/:id', adminOnly, supportController.adminUpdateStatus);

// --- CHAT ROUTES ---
router.get('/messages/:ticketId', supportController.getMessages);
router.post('/messages', supportController.postMessage);

module.exports = router;
