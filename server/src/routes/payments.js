const express = require('express');
const { db, logAudit } = require('../db');
const { authRequired, requireGroupMember } = require('../middleware/auth');
const { calculateGroupDebts } = require('../utils/debt');

const router = express.Router();

function getPaymentById(id) {
  return db
    .prepare(
      `SELECT p.*,
              fu.full_name as from_name, fu.avatar_color as from_avatar_color,
              tu.full_name as to_name, tu.avatar_color as to_avatar_color,
              cu.full_name as created_by_name,
              conf.full_name as confirmed_by_name
       FROM payments p
       JOIN users fu ON fu.id = p.from_user_id
       JOIN users tu ON tu.id = p.to_user_id
       JOIN users cu ON cu.id = p.created_by
       LEFT JOIN users conf ON conf.id = p.confirmed_by
       WHERE p.id = ?`
    )
    .get(id);
}

// Get computed debts for a group
router.get('/groups/:groupId/debts', authRequired, requireGroupMember, (req, res) => {
  const debts = calculateGroupDebts(req.groupId);
  res.json(debts);
});

// List payment history for a group
router.get('/groups/:groupId/payments', authRequired, requireGroupMember, (req, res) => {
  const payments = db
    .prepare(
      `SELECT p.*,
              fu.full_name as from_name, fu.avatar_color as from_avatar_color,
              tu.full_name as to_name, tu.avatar_color as to_avatar_color,
              cu.full_name as created_by_name,
              conf.full_name as confirmed_by_name
       FROM payments p
       JOIN users fu ON fu.id = p.from_user_id
       JOIN users tu ON tu.id = p.to_user_id
       JOIN users cu ON cu.id = p.created_by
       LEFT JOIN users conf ON conf.id = p.confirmed_by
       WHERE p.group_id = ?
       ORDER BY p.paid_at DESC, p.id DESC`
    )
    .all(req.groupId);

  res.json({ payments });
});

// Record a new payment ("đã trả"):
// - Only from_user_id or to_user_id can create the payment record.
// - If created by to_user_id (receiver), it is immediately 'confirmed'.
// - If created by from_user_id (debtor), it starts as 'pending' until receiver confirms!
const MAX_PAYMENT_VND = 1_000_000_000;
const MAX_PENDING_PER_PAIR = 3;

router.post('/groups/:groupId/payments', authRequired, requireGroupMember, (req, res) => {
  const { from_user_id, to_user_id, amount, note, paid_at } = req.body || {};

  const fromId = Number(from_user_id);
  const toId = Number(to_user_id);
  const amt = Math.round(Number(amount));

  if (!fromId || !toId || fromId === toId) {
    return res.status(400).json({ error: 'Người trả và người nhận phải là hai thành viên khác nhau.' });
  }
  if (!Number.isSafeInteger(amt) || amt <= 0) {
    return res.status(400).json({ error: 'Số tiền thanh toán phải lớn hơn 0.' });
  }
  if (amt > MAX_PAYMENT_VND) {
    return res.status(400).json({ error: 'Số tiền thanh toán vượt quá giới hạn tối đa (1.000.000.000đ).' });
  }
  if (req.user.id !== fromId && req.user.id !== toId) {
    return res.status(403).json({
      error: 'Chỉ người trả tiền hoặc người nhận tiền mới được ghi nhận giao dịch này.',
    });
  }

  const checkMember = db.prepare('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?');
  if (!checkMember.get(req.groupId, fromId) || !checkMember.get(req.groupId, toId)) {
    return res.status(400).json({ error: 'Cả người trả và người nhận phải thuộc nhóm này.' });
  }

  const paidAtValue =
    paid_at && String(paid_at).trim()
      ? String(paid_at).trim().replace('T', ' ')
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

  const isReceiverConfirming = req.user.id === toId;
  if (!isReceiverConfirming) {
    const pendingCount = db
      .prepare(
        `SELECT COUNT(*) as c FROM payments
         WHERE group_id = ? AND from_user_id = ? AND to_user_id = ? AND status = 'pending'`
      )
      .get(req.groupId, fromId, toId).c;
    if (pendingCount >= MAX_PENDING_PER_PAIR) {
      return res.status(429).json({
        error: `Bạn đã có ${MAX_PENDING_PER_PAIR} yêu cầu thanh toán đang chờ xác nhận với người này. Vui lòng đợi xác nhận hoặc hủy yêu cầu cũ.`,
      });
    }
  }
  const status = isReceiverConfirming ? 'confirmed' : 'pending';
  const confirmedBy = isReceiverConfirming ? req.user.id : null;
  const confirmedAt = isReceiverConfirming ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;

  const info = db
    .prepare(
      `INSERT INTO payments
       (group_id, from_user_id, to_user_id, amount, note, status, confirmed_by, confirmed_at, paid_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.groupId,
      fromId,
      toId,
      amt,
      (note || '').trim(),
      status,
      confirmedBy,
      confirmedAt,
      paidAtValue,
      req.user.id
    );

  const payment = getPaymentById(Number(info.lastInsertRowid));
  logAudit(
    req.groupId,
    req.user.id,
    isReceiverConfirming ? 'PAYMENT_CONFIRM' : 'PAYMENT_CREATE',
    isReceiverConfirming
      ? `Xác nhận đã nhận ${amt.toLocaleString('vi-VN')}đ từ ${payment.from_name}`
      : `Gửi yêu cầu xác nhận đã trả ${amt.toLocaleString('vi-VN')}đ cho ${payment.to_name}`
  );

  const debts = calculateGroupDebts(req.groupId);
  res.status(201).json({ payment, debts });
});

// Receiver confirms a pending payment
router.patch('/payments/:paymentId/confirm', authRequired, (req, res) => {
  const paymentId = Number(req.params.paymentId);
  const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
  if (!existing) {
    return res.status(404).json({ error: 'Không tìm thấy giao dịch thanh toán.' });
  }
  if (existing.to_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Chỉ người nhận tiền mới có quyền xác nhận đã nhận.' });
  }
  if (existing.status !== 'pending') {
    return res.status(400).json({ error: 'Giao dịch này đã được xử lý trước đó.' });
  }

  db.prepare(
    `UPDATE payments
     SET status = 'confirmed', confirmed_by = ?, confirmed_at = datetime('now')
     WHERE id = ?`
  ).run(req.user.id, paymentId);

  const payment = getPaymentById(paymentId);
  logAudit(
    existing.group_id,
    req.user.id,
    'PAYMENT_CONFIRM',
    `Xác nhận đã nhận ${existing.amount.toLocaleString('vi-VN')}đ từ ${payment.from_name}`
  );

  const debts = calculateGroupDebts(existing.group_id);
  res.json({ payment, debts });
});

// Receiver rejects a pending payment
router.patch('/payments/:paymentId/reject', authRequired, (req, res) => {
  const paymentId = Number(req.params.paymentId);
  const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
  if (!existing) {
    return res.status(404).json({ error: 'Không tìm thấy giao dịch thanh toán.' });
  }
  if (existing.to_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Chỉ người nhận tiền mới có quyền từ chối giao dịch này.' });
  }
  if (existing.status !== 'pending') {
    return res.status(400).json({ error: 'Giao dịch này đã được xử lý trước đó.' });
  }

  db.prepare(
    `UPDATE payments
     SET status = 'rejected', confirmed_by = ?, confirmed_at = datetime('now')
     WHERE id = ?`
  ).run(req.user.id, paymentId);

  const payment = getPaymentById(paymentId);
  logAudit(
    existing.group_id,
    req.user.id,
    'PAYMENT_REJECT',
    `Từ chối xác nhận khoản ${existing.amount.toLocaleString('vi-VN')}đ từ ${payment.from_name}`
  );

  const debts = calculateGroupDebts(existing.group_id);
  res.json({ payment, debts });
});

// Cancel/delete a payment: ONLY pending payments created by the user themselves.
// Confirmed payments CANNOT be deleted by anyone (even group leader)!
router.delete('/payments/:paymentId', authRequired, (req, res) => {
  const paymentId = Number(req.params.paymentId);
  const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
  if (!existing) {
    return res.status(404).json({ error: 'Không tìm thấy giao dịch thanh toán.' });
  }
  if (existing.status === 'confirmed') {
    return res.status(403).json({
      error: 'Không thể xóa giao dịch thanh toán đã được xác nhận để đảm bảo minh bạch công nợ.',
    });
  }
  if (existing.created_by !== req.user.id) {
    return res.status(403).json({ error: 'Chỉ người tạo yêu cầu thanh toán mới có quyền hủy.' });
  }

  db.prepare('DELETE FROM payments WHERE id = ?').run(paymentId);
  logAudit(
    existing.group_id,
    req.user.id,
    'PAYMENT_CANCEL',
    `Hủy yêu cầu thanh toán ${existing.amount.toLocaleString('vi-VN')}đ`
  );
  const debts = calculateGroupDebts(existing.group_id);
  res.json({ ok: true, debts });
});

module.exports = router;
