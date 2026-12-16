const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const multer = require('multer');
const { db, runTransaction, logAudit, uploadsDir } = require('../db');
const { authRequired, requireGroupMember } = require('../middleware/auth');
const { computeBillShares } = require('../utils/debt');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `receipt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ hỗ trợ tải lên tệp hình ảnh (JPG, PNG, WEBP).'));
    }
  },
});

function isValidImageMagicBytes(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (bytesRead < 4) return false;
    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
    // GIF: 47 49 46 38
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true;
    // WEBP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function cleanupUploadedFile(file) {
  if (file && file.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch {}
  }
}

function generateShareCode() {
  return 'BILL-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

function hydrateBill(bill) {
  if (!bill) return null;
  const participants = db
    .prepare(
      `SELECT bp.user_id, bp.share_amount, bp.share_percent,
              u.full_name, u.email, u.avatar_color
       FROM bill_participants bp
       JOIN users u ON u.id = bp.user_id
       WHERE bp.bill_id = ?
       ORDER BY u.full_name ASC`
    )
    .all(bill.id);
  return { ...bill, participants };
}

function parseParticipantsField(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return [];
}

// List bills in a group
router.get('/groups/:groupId/bills', authRequired, requireGroupMember, (req, res) => {
  const rows = db
    .prepare(
      `SELECT b.*,
              payer.full_name as paid_by_name, payer.avatar_color as paid_by_avatar_color,
              creator.full_name as created_by_name
       FROM bills b
       JOIN users payer ON payer.id = b.paid_by
       JOIN users creator ON creator.id = b.created_by
       WHERE b.group_id = ?
       ORDER BY b.bill_date DESC, b.id DESC`
    )
    .all(req.groupId);

  const bills = rows.map(hydrateBill);
  res.json({ bills });
});

// Create a bill in a group (supports multipart/form-data for receipt upload)
router.post(
  '/groups/:groupId/bills',
  authRequired,
  requireGroupMember,
  upload.single('receipt'),
  (req, res) => {
    try {
      const { title, description, bill_date, total_amount, paid_by, split_type } = req.body || {};
      const participantsInput = parseParticipantsField(req.body?.participants);

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập tên bill.' });
      }

      const payerId = Number(paid_by);
      const payerMember = db
        .prepare('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?')
        .get(req.groupId, payerId);
      if (!payerMember) {
        return res.status(400).json({ error: 'Người thanh toán phải là thành viên của nhóm.' });
      }

      const shares = computeBillShares(total_amount, split_type || 'equal', participantsInput);

      // Ensure all participants belong to the group
      const memberCheck = db.prepare(
        'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?'
      );
      for (const s of shares) {
        if (!memberCheck.get(req.groupId, s.user_id)) {
          return res.status(400).json({ error: 'Tất cả người tham gia bill phải thuộc nhóm này.' });
        }
      }

      if (req.file && !isValidImageMagicBytes(req.file.path)) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          error: 'Tệp tải lên không phải là hình ảnh hợp lệ (chỉ chấp nhận PNG, JPG, GIF, WEBP).',
        });
      }

      const receiptImage = req.file ? `/uploads/${req.file.filename}` : null;
      const dateStr =
        bill_date && /^\d{4}-\d{2}-\d{2}$/.test(String(bill_date).trim())
          ? String(bill_date).trim()
          : new Date().toISOString().slice(0, 10);

      const billId = runTransaction(() => {
        const info = db
          .prepare(
            `INSERT INTO bills
             (group_id, title, description, bill_date, total_amount, paid_by, split_type, receipt_image, share_code, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            req.groupId,
            title.trim(),
            (description || '').trim(),
            dateStr,
            Math.round(Number(total_amount)),
            payerId,
            split_type || 'equal',
            receiptImage,
            generateShareCode(),
            req.user.id
          );

        const newBillId = Number(info.lastInsertRowid);
        const insertP = db.prepare(
          `INSERT INTO bill_participants (bill_id, user_id, share_amount, share_percent)
           VALUES (?, ?, ?, ?)`
        );
        for (const s of shares) {
          insertP.run(newBillId, s.user_id, s.share_amount, s.share_percent);
        }
        logAudit(
          req.groupId,
          req.user.id,
          'BILL_CREATE',
          `Tạo bill "${title.trim()}" (${Math.round(Number(total_amount)).toLocaleString('vi-VN')}đ)`
        );
        return newBillId;
      });

      const created = db
        .prepare(
          `SELECT b.*,
                  payer.full_name as paid_by_name, payer.avatar_color as paid_by_avatar_color,
                  creator.full_name as created_by_name
           FROM bills b
           JOIN users payer ON payer.id = b.paid_by
           JOIN users creator ON creator.id = b.created_by
           WHERE b.id = ?`
        )
        .get(billId);

      res.status(201).json({ bill: hydrateBill(created) });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Không thể tạo bill.' });
    }
  }
);

// Get bill by share_code (QR / share link)
router.get('/bills/share/:shareCode', authRequired, (req, res) => {
  const code = String(req.params.shareCode || '').trim().toUpperCase();
  const bill = db
    .prepare(
      `SELECT b.*,
              g.name as group_name, g.invite_code as group_invite_code,
              payer.full_name as paid_by_name, payer.avatar_color as paid_by_avatar_color,
              creator.full_name as created_by_name
       FROM bills b
       JOIN groups g ON g.id = b.group_id
       JOIN users payer ON payer.id = b.paid_by
       JOIN users creator ON creator.id = b.created_by
       WHERE upper(b.share_code) = ?`
    )
    .get(code);

  if (!bill) {
    return res.status(404).json({ error: 'Không tìm thấy bill với mã chia sẻ này.' });
  }

  const membership = db
    .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(bill.group_id, req.user.id);

  const isMember = Boolean(membership);
  const hydrated = hydrateBill(bill);

  // Never leak group_invite_code or member emails to non-members
  if (!isMember) {
    delete hydrated.group_invite_code;
    hydrated.participants = hydrated.participants.map(({ email, ...rest }) => rest);
  }

  res.json({
    bill: hydrated,
    is_member: isMember,
  });
});

// Get single bill details
router.get('/bills/:billId', authRequired, (req, res) => {
  const billId = Number(req.params.billId);
  const bill = db
    .prepare(
      `SELECT b.*,
              g.name as group_name,
              payer.full_name as paid_by_name, payer.avatar_color as paid_by_avatar_color,
              creator.full_name as created_by_name
       FROM bills b
       JOIN groups g ON g.id = b.group_id
       JOIN users payer ON payer.id = b.paid_by
       JOIN users creator ON creator.id = b.created_by
       WHERE b.id = ?`
    )
    .get(billId);

  if (!bill) {
    return res.status(404).json({ error: 'Không tìm thấy bill.' });
  }

  const membership = db
    .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(bill.group_id, req.user.id);
  if (!membership) {
    return res.status(403).json({ error: 'Bạn không có quyền xem bill này.' });
  }

  res.json({ bill: hydrateBill(bill) });
});

// Update bill (atomic transaction)
router.put('/bills/:billId', authRequired, upload.single('receipt'), (req, res) => {
  try {
    const billId = Number(req.params.billId);
    const existing = db.prepare('SELECT * FROM bills WHERE id = ?').get(billId);
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy bill.' });
    }

    const membership = db
      .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
      .get(existing.group_id, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Bạn không phải là thành viên của nhóm.' });
    }
    if (existing.created_by !== req.user.id && existing.paid_by !== req.user.id) {
      return res.status(403).json({
        error: 'Chỉ người tạo bill hoặc người đã trả tiền bill mới có quyền chỉnh sửa.',
      });
    }

    const { title, description, bill_date, total_amount, paid_by, split_type, remove_receipt } =
      req.body || {};
    const participantsInput = parseParticipantsField(req.body?.participants);

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập tên bill.' });
    }

    const payerId = Number(paid_by);
    const memberCheck = db.prepare(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?'
    );
    if (!memberCheck.get(existing.group_id, payerId)) {
      return res.status(400).json({ error: 'Người thanh toán phải là thành viên của nhóm.' });
    }

    const shares = computeBillShares(total_amount, split_type || 'equal', participantsInput);
    for (const s of shares) {
      if (!memberCheck.get(existing.group_id, s.user_id)) {
        return res.status(400).json({ error: 'Tất cả người tham gia bill phải thuộc nhóm này.' });
      }
    }

    if (req.file && !isValidImageMagicBytes(req.file.path)) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        error: 'Tệp tải lên không phải là hình ảnh hợp lệ (chỉ chấp nhận PNG, JPG, GIF, WEBP).',
      });
    }

    const receiptImage = req.file
      ? `/uploads/${req.file.filename}`
      : remove_receipt === 'true'
        ? null
        : existing.receipt_image;

    const dateStr =
      bill_date && /^\d{4}-\d{2}-\d{2}$/.test(String(bill_date).trim())
        ? String(bill_date).trim()
        : existing.bill_date;

    runTransaction(() => {
      db.prepare(
        `UPDATE bills
         SET title = ?, description = ?, bill_date = ?, total_amount = ?, paid_by = ?,
             split_type = ?, receipt_image = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        title.trim(),
        (description || '').trim(),
        dateStr,
        Math.round(Number(total_amount)),
        payerId,
        split_type || 'equal',
        receiptImage,
        billId
      );

      db.prepare('DELETE FROM bill_participants WHERE bill_id = ?').run(billId);
      const insertP = db.prepare(
        `INSERT INTO bill_participants (bill_id, user_id, share_amount, share_percent)
         VALUES (?, ?, ?, ?)`
      );
      for (const s of shares) {
        insertP.run(billId, s.user_id, s.share_amount, s.share_percent);
      }

      const newTotal = Math.round(Number(total_amount));
      logAudit(
        existing.group_id,
        req.user.id,
        'BILL_UPDATE',
        `Sửa bill "${title.trim()}": ${existing.total_amount.toLocaleString('vi-VN')}đ → ${newTotal.toLocaleString('vi-VN')}đ`
      );
    });

    const updated = db
      .prepare(
        `SELECT b.*,
                payer.full_name as paid_by_name, payer.avatar_color as paid_by_avatar_color,
                creator.full_name as created_by_name
         FROM bills b
         JOIN users payer ON payer.id = b.paid_by
         JOIN users creator ON creator.id = b.created_by
         WHERE b.id = ?`
      )
      .get(billId);

    res.json({ bill: hydrateBill(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Không thể cập nhật bill.' });
  }
});

// Delete bill
router.delete('/bills/:billId', authRequired, (req, res) => {
  const billId = Number(req.params.billId);
  const existing = db.prepare('SELECT * FROM bills WHERE id = ?').get(billId);
  if (!existing) {
    return res.status(404).json({ error: 'Không tìm thấy bill.' });
  }
  const membership = db
    .prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(existing.group_id, req.user.id);
  if (!membership || (existing.created_by !== req.user.id && existing.paid_by !== req.user.id)) {
    return res.status(403).json({
      error: 'Chỉ người tạo bill hoặc người đã trả tiền bill mới có quyền xóa.',
    });
  }
  runTransaction(() => {
    db.prepare('DELETE FROM bills WHERE id = ?').run(billId);
    logAudit(
      existing.group_id,
      req.user.id,
      'BILL_DELETE',
      `Xóa bill "${existing.title}" (${existing.total_amount.toLocaleString('vi-VN')}đ)`
    );
  });
  res.json({ ok: true });
});

module.exports = router;
