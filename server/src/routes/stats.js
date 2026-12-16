const express = require('express');
const { db } = require('../db');
const { authRequired, requireGroupMember } = require('../middleware/auth');
const { calculateGroupDebts } = require('../utils/debt');

const router = express.Router();

// Overall dashboard for logged-in student
router.get('/dashboard', authRequired, (req, res) => {
  const groups = db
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

  let totalOwedToMe = 0;
  let totalIOwe = 0;
  const highlights = [];

  const enrichedGroups = groups.map((g) => {
    const debts = calculateGroupDebts(g.id);
    const mine = debts.memberBalances.find((m) => m.user_id === req.user.id);
    const myBalance = mine ? mine.net_balance : 0;

    if (myBalance > 0) totalOwedToMe += myBalance;
    if (myBalance < 0) totalIOwe += -myBalance;

    for (const d of debts.pairwiseDebts) {
      if (d.from_user_id === req.user.id || d.to_user_id === req.user.id) {
        highlights.push({
          ...d,
          group_id: g.id,
          group_name: g.name,
        });
      }
    }

    return {
      ...g,
      my_net_balance: myBalance,
    };
  });

  highlights.sort((a, b) => b.amount - a.amount);

  const recentBills = db
    .prepare(
      `SELECT b.id, b.group_id, b.title, b.bill_date, b.total_amount, b.split_type, b.share_code,
              g.name as group_name,
              u.full_name as paid_by_name, u.avatar_color as paid_by_avatar_color
       FROM bills b
       JOIN groups g ON g.id = b.group_id
       JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = ?
       JOIN users u ON u.id = b.paid_by
       ORDER BY b.bill_date DESC, b.id DESC
       LIMIT 8`
    )
    .all(req.user.id);

  res.json({
    summary: {
      group_count: enrichedGroups.length,
      total_owed_to_me: totalOwedToMe,
      total_i_owe: totalIOwe,
      net_balance: totalOwedToMe - totalIOwe,
    },
    groups: enrichedGroups,
    debt_highlights: highlights.slice(0, 8),
    recent_bills: recentBills,
  });
});

// Group-level statistics
router.get('/groups/:groupId/stats', authRequired, requireGroupMember, (req, res) => {
  const totals = db
    .prepare(
      `SELECT COUNT(*) as bill_count, COALESCE(SUM(total_amount), 0) as total_spent
       FROM bills WHERE group_id = ?`
    )
    .get(req.groupId);

  const paymentTotals = db
    .prepare(
      `SELECT COUNT(*) as payment_count, COALESCE(SUM(amount), 0) as total_settled
       FROM payments WHERE group_id = ? AND status = 'confirmed'`
    )
    .get(req.groupId);

  const monthly = db
    .prepare(
      `SELECT substr(bill_date, 1, 7) as month,
              COUNT(*) as bill_count,
              SUM(total_amount) as total_amount
       FROM bills
       WHERE group_id = ?
       GROUP BY substr(bill_date, 1, 7)
       ORDER BY month ASC`
    )
    .all(req.groupId);

  const { memberBalances } = calculateGroupDebts(req.groupId);

  const sortedByPaid = [...memberBalances].sort((a, b) => b.total_paid - a.total_paid);
  const topSpender = sortedByPaid[0] && sortedByPaid[0].total_paid > 0 ? sortedByPaid[0] : null;

  const debtors = memberBalances
    .filter((m) => m.net_balance < 0)
    .sort((a, b) => a.net_balance - b.net_balance);
  const topDebtor = debtors[0] || null;

  res.json({
    total_spent: totals.total_spent,
    bill_count: totals.bill_count,
    payment_count: paymentTotals.payment_count,
    total_settled: paymentTotals.total_settled,
    monthly,
    top_spender: topSpender,
    top_debtor: topDebtor,
    member_stats: memberBalances,
  });
});

module.exports = router;
