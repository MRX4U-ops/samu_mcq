const { supabaseAdmin } = require('../config/supabase');

// --- USER APIs ---

exports.createTicket = async (req, res) => {
  const { title, category, description, mcqId } = req.body;
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (!title || !String(title).trim() || !description || !String(description).trim()) {
    return res.status(400).json({ message: "Title and description are required" });
  }

  try {
    const cleanCategory = category || 'General Support';
    let priority = 'Low';
    if (['Payment Issue', 'Login Problem'].includes(cleanCategory)) priority = 'High';
    else if (['Technical Bug', 'Content Correction'].includes(cleanCategory)) priority = 'Medium';

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('support_tickets')
      .insert({
        user_id: userId,
        title: String(title).trim(),
        category: cleanCategory,
        priority,
        status: 'PENDING',
        description: String(description).trim(),
        mcq_id: mcqId || null
      })
      .select()
      .single();

    if (ticketError) {
      console.error('[Support] Create Ticket Error:', ticketError);
      throw ticketError;
    }

    console.log(`[Support] Ticket created successfully: ${ticket.id}`);
    res.status(201).json(ticket);
  } catch (error) {
    console.error('[Support] Create Exception:', error.message);
    res.status(500).json({ message: error.message });
  }
};

exports.getMyTickets = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const { data, error } = await supabaseAdmin
      .from('support_tickets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load tickets' });
  }
};

exports.getTicketById = async (req, res) => {
  try {
    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('support_tickets')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (ticketError || !ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    if (ticket.user_id !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied to this ticket' });
    }
    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load ticket' });
  }
};

// --- ADMIN APIs ---

exports.getAdminTickets = async (req, res) => {
  console.log('[Support] GET /admin/all (Admin)');
  try {
    const { data: tickets, error } = await supabaseAdmin
      .from('support_tickets')
      .select(`
        *,
        profiles (
          name,
          email
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[Support] Admin Get All Error:', error);
      throw error;
    }

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.adminUpdateStatus = async (req, res) => {
  const { status, admin_notes } = req.body;
  console.log(`[Support] PATCH /admin/status/${req.params.id} - Status: ${status}`);
  try {
    const { data, error } = await supabaseAdmin
      .from('support_tickets')
      .update({ status, admin_notes, updated_at: new Date() })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) {
      console.error('[Support] Admin Update Error:', error);
      throw error;
    }
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// --- CHAT APIs ---

exports.getMessages = async (req, res) => {
  const { ticketId } = req.params;
  try {
    const { data: ticket } = await supabaseAdmin
      .from('support_tickets')
      .select('id, user_id')
      .eq('id', ticketId)
      .maybeSingle();

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    if (ticket.user_id !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied to ticket messages' });
    }

    const { data, error } = await supabaseAdmin
      .from('ticket_messages')
      .select('*')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load messages' });
  }
};

exports.postMessage = async (req, res) => {
  const { ticketId, message, isAdminReply } = req.body;
  const senderId = req.user?.id;

  if (!senderId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (!ticketId || !message || !String(message).trim()) {
    return res.status(400).json({ message: "Ticket ID and message are required" });
  }

  try {
    const { data: ticket } = await supabaseAdmin
      .from('support_tickets')
      .select('id, user_id')
      .eq('id', ticketId)
      .maybeSingle();

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    if (ticket.user_id !== senderId && !req.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied to this ticket' });
    }

    const adminFlag = Boolean(isAdminReply) && Boolean(req.user.isAdmin);

    const { data, error } = await supabaseAdmin
      .from('ticket_messages')
      .insert({
        ticket_id: ticketId,
        sender_id: senderId,
        message: String(message).trim().slice(0, 4000),
        is_admin_reply: adminFlag
      })
      .select()
      .single();

    if (error) throw error;

    await supabaseAdmin
      .from('support_tickets')
      .update({
        ...(adminFlag ? { status: 'IN_PROGRESS' } : {}),
        updated_at: new Date()
      })
      .eq('id', ticketId);

    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ message: 'Failed to post message' });
  }
};
