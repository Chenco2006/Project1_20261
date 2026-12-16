const express = require('express');
const crypto = require('node:crypto');
const { db, runTransaction, logAudit } = require('../db');
const { authRequired, requireGroupMember, requireGroupLeader } = require('../middleware/auth');
const { calculateGroupDebts } = require('../utils/debt');

const router = express.Router();

function generateInviteCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// List all groups the current user belongs to
router.get('/', authRequired, (req, res) => {
  const rows = db
    .prepare(
      `SELECT g.*, gm.role as my_role,
        (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count,
        (SELECT COUNT(*) FROM bills WHERE group_id = g.id) as bill_count,
        (SELECT COALESCE(SUM(total_amount), 0) FROM bills WHERE group_id = g.id) as total_spent
       FROM groups g
       JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = ?
       ORDER BY g.created_at DESC`
    )
    .all(req.user.id);

  const groups = rows.map((g) => {
    const { memberBalances } = calculateGroupDebts(g.id);
    const mine = memberBalances.find((m) => m.user_id === req.user.id);
    return {
      ...g,
      my_net_balance: mine ? mine.net_balance : 0,
    };
  });

  res.json({ groups });
});

// Create a new group
router.post('/', authRequired, (req, res) => {
  const { name, description, category, member_identifiers } = req.body || {};
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập tên nhóm.' });
  }

  const inviteCode = generateInviteCode();
  const groupId = runTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO groups (name, description, category, invite_code, created_by)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(name.trim(), (description || '').trim(), category || 'other', inviteCode, req.user.id);

    const newGroupId = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(
      newGroupId,
      req.user.id,
      'leader'
    );

    if (Array.isArray(member_identifiers)) {
      const insertMember = db.prepare(
        'INSERT OR IGNORE INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)'
      );
      for (const ident of member_identifiers) {
        const clean = String(ident || '').trim();
        if (!clean) continue;
        const found = db
          .prepare('SELECT id FROM users WHERE lower(email) = lower(?) OR phone = ?')
          .get(clean, clean);
        if (found && found.id !== req.user.id) {
          insertMember.run(newGroupId, found.id, 'member');
        }
      }
    }
    return newGroupId;
  });

  const group = db.prepare('SELECT * FROM groups WHERE id = ?').get(groupId);
  res.status(201).json({ group });
});

// Preview group by invite code (for QR / invite link)
router.get('/invite/:inviteCode', authRequired, (req, res) => {
  const code = String(req.params.inviteCode || '').trim().toUpperCase();
  const group = db
    .prepare(
      `SELECT g.id, g.name, g.description, g.category, g.invite_code, g.created_at,
        u.full_name as creator_name,
        (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count
       FROM groups g
       JOIN users u ON u.id = g.created_by
       WHERE upper(g.invite_code) = ?`
    )
    .get(code);

  if (!group) {
    return res.status(404).json({ error: 'Mã mời nhóm không tồn tại hoặc đã hết hạn.' });
  }

  const membership = db
    .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(group.id, req.user.id);

  res.json({ group, is_member: Boolean(membership) });
});

// Join group via invite code
router.post('/join/:inviteCode', authRequired, (req, res) => {
  const code = String(req.params.inviteCode || '').trim().toUpperCase();
  const group = db.prepare('SELECT * FROM groups WHERE upper(invite_code) = ?').get(code);
  if (!group) {
    return res.status(404).json({ error: 'Mã mời nhóm không tồn tại.' });
  }

  const existing = db
    .prepare('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(group.id, req.user.id);

  if (!existing) {
    db.prepare('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(
      group.id,
      req.user.id,
      'member'
    );
  }

  res.json({ group, joined: !existing });
});

// Get group details
router.get('/:groupId', authRequired, requireGroupMember, (req, res) => {
  const group = db
    .prepare(
      `SELECT g.*, u.full_name as creator_name
       FROM groups g
       JOIN users u ON u.id = g.created_by
       WHERE g.id = ?`
    )
    .get(req.groupId);

  const members = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.bank_info, u.avatar_color, gm.role, gm.joined_at
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = ?
       ORDER BY gm.role DESC, gm.joined_at ASC`
    )
    .all(req.groupId);

  const summary = db
    .prepare(
      `SELECT COUNT(*) as bill_count, COALESCE(SUM(total_amount), 0) as total_spent
       FROM bills WHERE group_id = ?`
    )
    .get(req.groupId);

  const debts = calculateGroupDebts(req.groupId);

  res.json({
    group: {
      ...group,
      my_role: req.membership.role,
      bill_count: summary.bill_count,
      total_spent: summary.total_spent,
    },
    members,
    debts,
  });
});

// Update group info (leader only)
router.put('/:groupId', authRequired, requireGroupMember, requireGroupLeader, (req, res) => {
  const { name, description, category, regenerate_code } = req.body || {};
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Tên nhóm không được để trống.' });
  }

  const current = db.prepare('SELECT invite_code FROM groups WHERE id = ?').get(req.groupId);
  const newCode = regenerate_code ? generateInviteCode() : current.invite_code;

  db.prepare(
    `UPDATE groups SET name = ?, description = ?, category = ?, invite_code = ? WHERE id = ?`
  ).run(name.trim(), (description || '').trim(), category || 'other', newCode, req.groupId);

  logAudit(req.groupId, req.user.id, 'GROUP_UPDATE', `Cập nhật thông tin nhóm "${name.trim()}"`);
  const updated = db.prepare('SELECT * FROM groups WHERE id = ?').get(req.groupId);
  res.json({ group: updated });
});

// Delete group (leader only, blocked if unsettled debts or pending payments exist)
router.delete('/:groupId', authRequired, requireGroupMember, requireGroupLeader, (req, res) => {
  const { memberBalances } = calculateGroupDebts(req.groupId);
  const hasDebt = memberBalances.some((m) => m.net_balance !== 0);
  const pendingCount = db
    .prepare("SELECT COUNT(*) as c FROM payments WHERE group_id = ? AND status = 'pending'")
    .get(req.groupId).c;

  if (hasDebt || pendingCount > 0) {
    return res.status(400).json({
      error:
        'Không thể xóa nhóm khi vẫn còn công nợ chưa tất toán hoặc giao dịch thanh toán đang chờ xác nhận.',
    });
  }

  db.prepare('DELETE FROM groups WHERE id = ?').run(req.groupId);
  res.json({ ok: true });
});

// View immutable audit log for a group
router.get('/:groupId/audit-logs', authRequired, requireGroupMember, (req, res) => {
  const logs = db
    .prepare(
      `SELECT a.*, u.full_name as actor_name, u.avatar_color as actor_avatar_color
       FROM audit_logs a
       JOIN users u ON u.id = a.actor_id
       WHERE a.group_id = ?
       ORDER BY a.id DESC
       LIMIT 100`
    )
    .all(req.groupId);
  res.json({ logs });
});

// Add member to group by email, phone, or user_id (leader only)
router.post('/:groupId/members', authRequired, requireGroupMember, requireGroupLeader, (req, res) => {
  const { identifier, user_id } = req.body || {};
  let targetUser = null;

  if (user_id) {
    targetUser = db
      .prepare('SELECT id, full_name, email, phone, avatar_color FROM users WHERE id = ?')
      .get(Number(user_id));
  } else if (identifier && String(identifier).trim()) {
    const clean = String(identifier).trim();
    targetUser = db
      .prepare('SELECT id, full_name, email, phone, avatar_color FROM users WHERE lower(email) = lower(?) OR phone = ?')
      .get(clean, clean);
  }

  if (!targetUser) {
    return res.status(404).json({
      error: 'Không tìm thấy tài khoản sinh viên với email hoặc số điện thoại này.',
    });
  }

  const already = db
    .prepare('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(req.groupId, targetUser.id);

  if (already) {
    return res.status(409).json({ error: 'Thành viên này đã ở trong nhóm.' });
  }

  db.prepare('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(
    req.groupId,
    targetUser.id,
    'member'
  );
  logAudit(req.groupId, req.user.id, 'MEMBER_ADD', `Thêm thành viên ${targetUser.full_name} vào nhóm`);

  res.status(201).json({ member: { ...targetUser, role: 'member' } });
});

// Remove member from group (leader removes someone, or member leaves)
router.delete('/:groupId/members/:userId', authRequired, requireGroupMember, (req, res) => {
  const targetUserId = Number(req.params.userId);
  const isSelf = targetUserId === req.user.id;

  if (!isSelf && req.membership.role !== 'leader') {
    return res.status(403).json({ error: 'Chỉ trưởng nhóm mới có quyền xóa thành viên khác.' });
  }

  const targetMembership = db
    .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(req.groupId, targetUserId);

  if (!targetMembership) {
    return res.status(404).json({ error: 'Thành viên không tồn tại trong nhóm.' });
  }

  if (targetMembership.role === 'leader') {
    const leaderCount = db
      .prepare("SELECT COUNT(*) as c FROM group_members WHERE group_id = ? AND role = 'leader'")
      .get(req.groupId).c;
    if (leaderCount <= 1) {
      return res.status(400).json({
        error: 'Không thể rời hoặc xóa trưởng nhóm duy nhất. Hãy chuyển quyền trưởng nhóm trước.',
      });
    }
  }

  // Ensure data consistency: prevent removing someone with unsettled balance or pending payments
  const { memberBalances } = calculateGroupDebts(req.groupId);
  const bal = memberBalances.find((m) => m.user_id === targetUserId);
  if (bal && bal.net_balance !== 0) {
    return res.status(400).json({
      error: `Thành viên này vẫn còn công nợ chưa thanh toán (${bal.net_balance.toLocaleString('vi-VN')}đ). Vui lòng tất toán trước khi xóa.`,
    });
  }

  const pendingPay = db
    .prepare(
      `SELECT COUNT(*) as c FROM payments
       WHERE group_id = ? AND status = 'pending' AND (from_user_id = ? OR to_user_id = ?)`
    )
    .get(req.groupId, targetUserId, targetUserId).c;
  if (pendingPay > 0) {
    return res.status(400).json({
      error: 'Thành viên này đang có giao dịch thanh toán chờ xác nhận. Vui lòng xử lý trước khi xóa.',
    });
  }

  const targetUser = db.prepare('SELECT full_name FROM users WHERE id = ?').get(targetUserId);
  db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(
    req.groupId,
    targetUserId
  );
  logAudit(
    req.groupId,
    req.user.id,
    'MEMBER_REMOVE',
    isSelf ? 'Rời khỏi nhóm' : `Xóa thành viên ${targetUser?.full_name || targetUserId} khỏi nhóm`
  );
  res.json({ ok: true });
});

// Update member role (leader only)
router.patch(
  '/:groupId/members/:userId/role',
  authRequired,
  requireGroupMember,
  requireGroupLeader,
  (req, res) => {
    const targetUserId = Number(req.params.userId);
    const { role } = req.body || {};
    if (!['leader', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Vai trò không hợp lệ.' });
    }
    if (targetUserId === req.user.id && role === 'member') {
      const leaderCount = db
        .prepare("SELECT COUNT(*) as c FROM group_members WHERE group_id = ? AND role = 'leader'")
        .get(req.groupId).c;
      if (leaderCount <= 1) {
        return res.status(400).json({ error: 'Nhóm phải có ít nhất 1 trưởng nhóm.' });
      }
    }
    const targetMembership = db
      .prepare('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?')
      .get(req.groupId, targetUserId);
    if (!targetMembership) {
      return res.status(404).json({ error: 'Thành viên không tồn tại trong nhóm.' });
    }
    const targetUser = db.prepare('SELECT full_name FROM users WHERE id = ?').get(targetUserId);
    db.prepare('UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?').run(
      role,
      req.groupId,
      targetUserId
    );
    logAudit(
      req.groupId,
      req.user.id,
      'ROLE_CHANGE',
      `Đổi vai trò của ${targetUser?.full_name || targetUserId} thành ${role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}`
    );
    res.json({ ok: true });
  }
);

module.exports = router;
