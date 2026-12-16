const { db } = require('../db');

/**
 * Compute comprehensive debt breakdown for a group:
 * - memberBalances: for each member -> totalPaid (bills), totalShare (bills),
 *   totalSettledOut (payments sent), totalSettledIn (payments received), netBalance
 *   (positive = owed money / đang cho vay tạm, negative = owes money / đang nợ)
 * - pairwiseDebts: direct net debts between pairs of members (from -> to : amount)
 * - simplifiedDebts: minimum-transfer settlement suggestions (greedy matching)
 */
function calculateGroupDebts(groupId) {
  const members = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.bank_info, u.avatar_color, gm.role
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = ?
       ORDER BY gm.role DESC, u.full_name ASC`
    )
    .all(groupId);

  const memberMap = new Map();
  for (const m of members) {
    memberMap.set(m.id, {
      user_id: m.id,
      full_name: m.full_name,
      email: m.email,
      phone: m.phone,
      bank_info: m.bank_info,
      avatar_color: m.avatar_color,
      role: m.role,
      total_paid: 0,
      total_share: 0,
      total_settled_out: 0,
      total_settled_in: 0,
      net_balance: 0,
    });
  }

  // Pairwise matrix: key `${fromId}:${toId}` => amount (fromId owes toId)
  const pairRaw = new Map();
  const addDebt = (fromId, toId, amount) => {
    if (fromId === toId || amount <= 0) return;
    const key = `${fromId}:${toId}`;
    pairRaw.set(key, (pairRaw.get(key) || 0) + amount);
  };

  // Ensure any historical user referenced in bills/payments exists in map
  const ensureUser = (userId) => {
    if (memberMap.has(userId)) return;
    const u = db
      .prepare('SELECT id, full_name, email, phone, bank_info, avatar_color FROM users WHERE id = ?')
      .get(userId);
    if (u) {
      memberMap.set(u.id, {
        user_id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        bank_info: u.bank_info,
        avatar_color: u.avatar_color,
        role: 'former',
        total_paid: 0,
        total_share: 0,
        total_settled_out: 0,
        total_settled_in: 0,
        net_balance: 0,
      });
    }
  };

  // 1. Process all bills & participants
  const bills = db
    .prepare('SELECT id, paid_by, total_amount FROM bills WHERE group_id = ?')
    .all(groupId);

  const participantStmt = db.prepare(
    'SELECT user_id, share_amount FROM bill_participants WHERE bill_id = ?'
  );

  for (const bill of bills) {
    ensureUser(bill.paid_by);
    memberMap.get(bill.paid_by).total_paid += bill.total_amount;

    const participants = participantStmt.all(bill.id);
    for (const p of participants) {
      ensureUser(p.user_id);
      memberMap.get(p.user_id).total_share += p.share_amount;
      if (p.user_id !== bill.paid_by && p.share_amount > 0) {
        addDebt(p.user_id, bill.paid_by, p.share_amount);
      }
    }
  }

  // 2. Process all confirmed payments ("đã xác nhận")
  const payments = db
    .prepare(
      "SELECT from_user_id, to_user_id, amount FROM payments WHERE group_id = ? AND status = 'confirmed'"
    )
    .all(groupId);

  for (const pay of payments) {
    ensureUser(pay.from_user_id);
    ensureUser(pay.to_user_id);
    memberMap.get(pay.from_user_id).total_settled_out += pay.amount;
    memberMap.get(pay.to_user_id).total_settled_in += pay.amount;
    // Paying from -> to reduces (from owes to), which is equivalent to adding debt (to owes from)
    addDebt(pay.to_user_id, pay.from_user_id, pay.amount);
  }

  // 3. Net balance for each member
  // net_balance = (total_paid - total_share) + total_settled_out - total_settled_in
  const memberBalances = Array.from(memberMap.values()).map((m) => {
    const net_balance = m.total_paid - m.total_share + m.total_settled_out - m.total_settled_in;
    return { ...m, net_balance };
  });

  // 4. Net pairwise debts (cancel A->B against B->A)
  const userIds = Array.from(memberMap.keys());
  const pairwiseDebts = [];
  for (let i = 0; i < userIds.length; i++) {
    for (let j = i + 1; j < userIds.length; j++) {
      const a = userIds[i];
      const b = userIds[j];
      const aOwesB = pairRaw.get(`${a}:${b}`) || 0;
      const bOwesA = pairRaw.get(`${b}:${a}`) || 0;
      const diff = aOwesB - bOwesA;
      if (diff > 0) {
        pairwiseDebts.push({
          from_user_id: a,
          from_name: memberMap.get(a).full_name,
          from_avatar_color: memberMap.get(a).avatar_color,
          to_user_id: b,
          to_name: memberMap.get(b).full_name,
          to_avatar_color: memberMap.get(b).avatar_color,
          to_bank_info: memberMap.get(b).bank_info,
          amount: diff,
        });
      } else if (diff < 0) {
        pairwiseDebts.push({
          from_user_id: b,
          from_name: memberMap.get(b).full_name,
          from_avatar_color: memberMap.get(b).avatar_color,
          to_user_id: a,
          to_name: memberMap.get(a).full_name,
          to_avatar_color: memberMap.get(a).avatar_color,
          to_bank_info: memberMap.get(a).bank_info,
          amount: -diff,
        });
      }
    }
  }
  pairwiseDebts.sort((x, y) => y.amount - x.amount);

  // 5. Simplified debts (minimum transactions using net balances)
  const debtors = memberBalances
    .filter((m) => m.net_balance < 0)
    .map((m) => ({ user_id: m.user_id, amount: -m.net_balance }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = memberBalances
    .filter((m) => m.net_balance > 0)
    .map((m) => ({ user_id: m.user_id, amount: m.net_balance }))
    .sort((a, b) => b.amount - a.amount);

  const simplifiedDebts = [];
  let di = 0;
  let ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const settle = Math.min(debtors[di].amount, creditors[ci].amount);
    if (settle > 0) {
      const from = memberMap.get(debtors[di].user_id);
      const to = memberMap.get(creditors[ci].user_id);
      simplifiedDebts.push({
        from_user_id: from.user_id,
        from_name: from.full_name,
        from_avatar_color: from.avatar_color,
        to_user_id: to.user_id,
        to_name: to.full_name,
        to_avatar_color: to.avatar_color,
        to_bank_info: to.bank_info,
        amount: settle,
      });
    }
    debtors[di].amount -= settle;
    creditors[ci].amount -= settle;
    if (debtors[di].amount === 0) di++;
    if (creditors[ci].amount === 0) ci++;
  }

  return {
    memberBalances,
    pairwiseDebts,
    simplifiedDebts,
  };
}

/**
 * Compute exact integer share amounts for a bill given split_type and participants input.
 * Validates totals and distributes rounding remainder deterministically.
 */
const MAX_AMOUNT_VND = 1_000_000_000;

function computeBillShares(totalAmount, splitType, participantsInput) {
  const total = Math.round(Number(totalAmount));
  if (!Number.isSafeInteger(total) || total <= 0) {
    throw new Error('Tổng số tiền bill phải lớn hơn 0.');
  }
  if (total > MAX_AMOUNT_VND) {
    throw new Error('Tổng số tiền bill vượt quá giới hạn tối đa (1.000.000.000đ).');
  }
  if (!Array.isArray(participantsInput) || participantsInput.length === 0) {
    throw new Error('Phải có ít nhất 1 người tham gia bill.');
  }

  // Deduplicate user_ids
  const seen = new Set();
  const clean = [];
  for (const item of participantsInput) {
    const uid = Number(item.user_id);
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    clean.push({
      user_id: uid,
      share_amount: item.share_amount !== undefined ? Number(item.share_amount) : 0,
      share_percent: item.share_percent !== undefined ? Number(item.share_percent) : null,
    });
  }

  if (clean.length === 0) {
    throw new Error('Danh sách người tham gia không hợp lệ.');
  }

  if (splitType === 'equal') {
    const base = Math.floor(total / clean.length);
    let remainder = total - base * clean.length;
    return clean.map((p) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      return {
        user_id: p.user_id,
        share_amount: base + extra,
        share_percent: Number((100 / clean.length).toFixed(2)),
      };
    });
  }

  if (splitType === 'exact') {
    let sum = 0;
    const result = clean.map((p) => {
      const amt = Math.round(p.share_amount);
      if (!Number.isFinite(amt) || amt < 0) {
        throw new Error('Số tiền chia cho từng người không được âm.');
      }
      sum += amt;
      return {
        user_id: p.user_id,
        share_amount: amt,
        share_percent: Number(((amt / total) * 100).toFixed(2)),
      };
    });
    if (sum !== total) {
      throw new Error(
        `Tổng số tiền chia (${sum.toLocaleString('vi-VN')}đ) phải bằng tổng bill (${total.toLocaleString('vi-VN')}đ).`
      );
    }
    return result;
  }

  if (splitType === 'percentage') {
    let pctSum = 0;
    for (const p of clean) {
      if (!Number.isFinite(p.share_percent) || p.share_percent < 0) {
        throw new Error('Tỷ lệ phần trăm không hợp lệ.');
      }
      pctSum += p.share_percent;
    }
    if (Math.abs(pctSum - 100) > 0.05) {
      throw new Error(`Tổng tỷ lệ phần trăm phải bằng 100% (hiện tại là ${pctSum.toFixed(2)}%).`);
    }
    let allocated = 0;
    return clean.map((p, idx) => {
      let amt;
      if (idx === clean.length - 1) {
        amt = total - allocated;
      } else {
        amt = Math.round((total * p.share_percent) / 100);
        allocated += amt;
      }
      return {
        user_id: p.user_id,
        share_amount: Math.max(0, amt),
        share_percent: Number(p.share_percent.toFixed(2)),
      };
    });
  }

  throw new Error('Kiểu chia bill không được hỗ trợ.');
}

module.exports = { calculateGroupDebts, computeBillShares };
