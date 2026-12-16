const jwt = require('jsonwebtoken');
const { db } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'student-expense-splitter-dev-secret-2026';

function signToken(userId, tokenVersion = 1) {
  return jwt.sign({ userId, tokenVersion }, JWT_SECRET, { expiresIn: '7d' });
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare(
        'SELECT id, full_name, email, phone, bank_info, avatar_color, token_version, created_at FROM users WHERE id = ?'
      )
      .get(payload.userId);
    if (!user) {
      return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ.' });
    }
    if ((payload.tokenVersion || 1) !== user.token_version) {
      return res.status(401).json({
        error: 'Phiên đăng nhập đã bị thu hồi do mật khẩu thay đổi. Vui lòng đăng nhập lại.',
      });
    }
    const { token_version, ...safeUser } = user;
    req.user = safeUser;
    req.tokenVersion = token_version;
    next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' });
  }
}

function requireGroupMember(req, res, next) {
  const groupId = Number(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: 'Mã nhóm không hợp lệ.' });
  }
  const membership = db
    .prepare('SELECT id, group_id, user_id, role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(groupId, req.user.id);
  if (!membership) {
    return res.status(403).json({ error: 'Bạn không phải là thành viên của nhóm này.' });
  }
  req.groupId = groupId;
  req.membership = membership;
  next();
}

function requireGroupLeader(req, res, next) {
  if (!req.membership || req.membership.role !== 'leader') {
    return res.status(403).json({ error: 'Chỉ trưởng nhóm mới có quyền thực hiện thao tác này.' });
  }
  next();
}

module.exports = {
  JWT_SECRET,
  signToken,
  authRequired,
  requireGroupMember,
  requireGroupLeader,
};
