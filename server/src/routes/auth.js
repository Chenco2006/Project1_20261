const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { authRequired, signToken } = require('../middleware/auth');

const router = express.Router();

const AVATAR_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0891b2', '#4f46e5'];

// Lightweight in-memory brute-force protection for login (15 failed attempts / 15 minutes per IP + identifier)
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = Number(process.env.MAX_LOGIN_FAILURES || 15);

function getAttemptKey(req, loginId) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return `${ip}:${loginId.toLowerCase()}`;
}

function checkRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { blocked: false };
  }
  if (entry.count >= MAX_LOGIN_FAILURES) {
    return { blocked: true, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { blocked: false };
}

function recordLoginFailure(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(key) {
  loginAttempts.delete(key);
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '***';
  const visible = local.length <= 2 ? local[0] || '*' : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

// Register
router.post('/register', (req, res) => {
  const { full_name, email, phone, password, bank_info } = req.body || {};

  if (!full_name || !full_name.trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập họ và tên.' });
  }
  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập email.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone && phone.trim() ? phone.trim() : null;

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existingEmail) {
    return res.status(409).json({ error: 'Email này đã được đăng ký.' });
  }
  if (cleanPhone) {
    const existingPhone = db.prepare('SELECT id FROM users WHERE phone = ?').get(cleanPhone);
    if (existingPhone) {
      return res.status(409).json({ error: 'Số điện thoại này đã được đăng ký.' });
    }
  }

  const passwordHash = bcrypt.hashSync(String(password), 10);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  const info = db
    .prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, bank_info, avatar_color)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(full_name.trim(), cleanEmail, cleanPhone, passwordHash, (bank_info || '').trim(), avatarColor);

  const userId = Number(info.lastInsertRowid);
  const user = db
    .prepare('SELECT id, full_name, email, phone, bank_info, avatar_color, created_at FROM users WHERE id = ?')
    .get(userId);

  const token = signToken(userId, 1);
  res.status(201).json({ token, user });
});

// Login (supports email or phone) with brute-force rate limiting
router.post('/login', (req, res) => {
  const { identifier, email, password } = req.body || {};
  const loginId = (identifier || email || '').trim();

  if (!loginId || !password) {
    return res.status(400).json({ error: 'Vui lòng nhập email/số điện thoại và mật khẩu.' });
  }

  const key = getAttemptKey(req, loginId);
  const rl = checkRateLimit(key);
  if (rl.blocked) {
    return res.status(429).json({
      error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
    });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?) OR phone = ?')
    .get(loginId, loginId);

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    recordLoginFailure(key);
    return res.status(401).json({ error: 'Email/số điện thoại hoặc mật khẩu không đúng.' });
  }

  clearLoginFailures(key);
  const token = signToken(user.id, user.token_version || 1);
  const { password_hash, token_version, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

// Get current user
router.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

// Update profile (invalidates all previous JWT tokens when password changes)
router.put('/profile', authRequired, (req, res) => {
  const { full_name, phone, bank_info, avatar_color, current_password, new_password } = req.body || {};

  if (!full_name || !full_name.trim()) {
    return res.status(400).json({ error: 'Họ và tên không được để trống.' });
  }

  const cleanPhone = phone && phone.trim() ? phone.trim() : null;
  if (cleanPhone) {
    const dup = db
      .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
      .get(cleanPhone, req.user.id);
    if (dup) {
      return res.status(409).json({ error: 'Số điện thoại này đã được tài khoản khác sử dụng.' });
    }
  }

  let newToken = null;
  if (new_password) {
    if (String(new_password).length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }
    const fullUser = db
      .prepare('SELECT password_hash, token_version FROM users WHERE id = ?')
      .get(req.user.id);
    if (!current_password || !bcrypt.compareSync(String(current_password), fullUser.password_hash)) {
      return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    }
    const newHash = bcrypt.hashSync(String(new_password), 10);
    const nextVersion = (fullUser.token_version || 1) + 1;
    db.prepare('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?').run(
      newHash,
      nextVersion,
      req.user.id
    );
    newToken = signToken(req.user.id, nextVersion);
  }

  const safeColor =
    typeof avatar_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(avatar_color.trim())
      ? avatar_color.trim()
      : req.user.avatar_color;

  db.prepare(
    `UPDATE users
     SET full_name = ?, phone = ?, bank_info = ?, avatar_color = ?
     WHERE id = ?`
  ).run(
    full_name.trim(),
    cleanPhone,
    (bank_info || '').trim(),
    safeColor,
    req.user.id
  );

  const updated = db
    .prepare('SELECT id, full_name, email, phone, bank_info, avatar_color, created_at FROM users WHERE id = ?')
    .get(req.user.id);

  res.json(newToken ? { user: updated, token: newToken } : { user: updated });
});

// Hardened user search: requires >= 3 characters, never exposes raw phone or dumps user list
router.get('/users/search', authRequired, (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 3) {
    return res.json({ users: [] });
  }
  const like = `%${q}%`;
  const rows = db
    .prepare(
      `SELECT id, full_name, email, avatar_color
       FROM users
       WHERE id != ? AND (full_name LIKE ? OR lower(email) = lower(?) OR phone = ?)
       ORDER BY full_name ASC LIMIT 10`
    )
    .all(req.user.id, like, q, q);

  const users = rows.map((u) => ({
    id: u.id,
    full_name: u.full_name,
    email_masked: maskEmail(u.email),
    avatar_color: u.avatar_color,
  }));
  res.json({ users });
});

module.exports = router;
