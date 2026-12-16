const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORT = 4099;
const BASE = `http://127.0.0.1:${PORT}`;
const TMP_DB = path.join(__dirname, 'test_run.db');

let serverProc;

function cleanupDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = TMP_DB + suffix;
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {}
    }
  }
}

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Test server failed to start');
}

async function api(urlPath, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${urlPath}`, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  cleanupDb();
  serverProc = spawn('node', [path.join(__dirname, '..', 'src', 'index.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: TMP_DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await waitForServer();
});

after(async () => {
  if (serverProc) {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 250));
  }
  cleanupDb();
});

describe('1. Quản lý tài khoản & Hồ sơ cá nhân (Auth & Profile)', () => {
  let token;

  it('Đăng ký tài khoản mới thành công', async () => {
    const res = await api('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Sinh Viên Test',
        email: 'svtest@sv.edu.vn',
        phone: '0999888777',
        password: 'password123',
        bank_info: 'VCB - 999888777 - SINH VIEN TEST',
      },
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.token);
    assert.equal(res.data.user.email, 'svtest@sv.edu.vn');
    token = res.data.token;
  });

  it('Từ chối đăng ký trùng email hoặc mật khẩu dưới 6 ký tự', async () => {
    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: { full_name: 'Dup', email: 'svtest@sv.edu.vn', password: 'password123' },
    });
    assert.equal(dup.status, 409);

    const shortPw = await api('/api/auth/register', {
      method: 'POST',
      body: { full_name: 'Short', email: 'short@sv.edu.vn', password: '123' },
    });
    assert.equal(shortPw.status, 400);
  });

  it('Đăng nhập thành công bằng email và bằng số điện thoại', async () => {
    const byEmail = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'svtest@sv.edu.vn', password: 'password123' },
    });
    assert.equal(byEmail.status, 200);

    const byPhone = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: '0999888777', password: 'password123' },
    });
    assert.equal(byPhone.status, 200);
  });

  it('Từ chối đăng nhập sai mật khẩu và từ chối API khi thiếu token', async () => {
    const wrong = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'svtest@sv.edu.vn', password: 'wrong' },
    });
    assert.equal(wrong.status, 401);

    const noToken = await api('/api/auth/me');
    assert.equal(noToken.status, 401);
  });

  it('Cập nhật hồ sơ cá nhân & đổi mật khẩu', async () => {
    const upd = await api('/api/auth/profile', {
      method: 'PUT',
      token,
      body: {
        full_name: 'Sinh Viên Test Updated',
        phone: '0999888777',
        bank_info: 'MB - 0999888777',
        current_password: 'password123',
        new_password: 'newpassword456',
      },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.user.full_name, 'Sinh Viên Test Updated');
    assert.equal(upd.data.user.bank_info, 'MB - 0999888777');

    // Old token MUST be revoked immediately (token_version incremented), new token works
    assert.ok(upd.data.token);
    const oldTokenCheck = await api('/api/auth/me', { token });
    assert.equal(oldTokenCheck.status, 401);
    const newTokenCheck = await api('/api/auth/me', { token: upd.data.token });
    assert.equal(newTokenCheck.status, 200);

    // Old password should fail, new password should succeed
    const oldLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'svtest@sv.edu.vn', password: 'password123' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'svtest@sv.edu.vn', password: 'newpassword456' },
    });
    assert.equal(newLogin.status, 200);
  });
});

describe('2. Quản lý nhóm, phân quyền & mã QR mời nhóm (Groups & Roles)', () => {
  let leaderToken;
  let memberToken;
  let memberId;
  let outsiderToken;
  let groupId;
  let inviteCode;

  before(async () => {
    const l = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhanh@sv.edu.vn', password: '123456' },
    });
    leaderToken = l.data.token;

    const m = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'quocbao@sv.edu.vn', password: '123456' },
    });
    memberToken = m.data.token;
    memberId = m.data.user.id;

    const o = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'giahan@sv.edu.vn', password: '123456' },
    });
    outsiderToken = o.data.token;
  });

  it('Tạo nhóm mới -> người tạo là trưởng nhóm và có mã mời', async () => {
    const res = await api('/api/groups', {
      method: 'POST',
      token: leaderToken,
      body: { name: 'Nhóm Kiểm Thử', description: 'Mô tả nhóm', category: 'lop' },
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.group.invite_code);
    groupId = res.data.group.id;
    inviteCode = res.data.group.invite_code;

    const detail = await api(`/api/groups/${groupId}`, { token: leaderToken });
    assert.equal(detail.data.group.my_role, 'leader');
  });

  it('Xem trước nhóm qua mã mời QR và tham gia nhóm bằng mã mời', async () => {
    const preview = await api(`/api/groups/invite/${inviteCode}`, { token: memberToken });
    assert.equal(preview.status, 200);
    assert.equal(preview.data.is_member, false);

    const join = await api(`/api/groups/join/${inviteCode}`, {
      method: 'POST',
      token: memberToken,
    });
    assert.equal(join.status, 200);
    assert.equal(join.data.joined, true);
  });

  it('Phân quyền: thành viên thường không được sửa/xóa nhóm, người ngoài không được xem', async () => {
    const outsiderView = await api(`/api/groups/${groupId}`, { token: outsiderToken });
    assert.equal(outsiderView.status, 403);

    const memberEdit = await api(`/api/groups/${groupId}`, {
      method: 'PUT',
      token: memberToken,
      body: { name: 'Hack tên nhóm' },
    });
    assert.equal(memberEdit.status, 403);

    const leaderEdit = await api(`/api/groups/${groupId}`, {
      method: 'PUT',
      token: leaderToken,
      body: { name: 'Nhóm Kiểm Thử Đã Đổi Tên', description: 'OK', category: 'clb' },
    });
    assert.equal(leaderEdit.status, 200);
    assert.equal(leaderEdit.data.group.name, 'Nhóm Kiểm Thử Đã Đổi Tên');
  });

  it('Thêm thành viên trực tiếp, cấp/hạ quyền trưởng nhóm và xóa thành viên khi hết nợ', async () => {
    const add = await api(`/api/groups/${groupId}/members`, {
      method: 'POST',
      token: leaderToken,
      body: { identifier: 'thaochi@sv.edu.vn' },
    });
    assert.equal(add.status, 201);

    const promote = await api(`/api/groups/${groupId}/members/${memberId}/role`, {
      method: 'PATCH',
      token: leaderToken,
      body: { role: 'leader' },
    });
    assert.equal(promote.status, 200);

    const demote = await api(`/api/groups/${groupId}/members/${memberId}/role`, {
      method: 'PATCH',
      token: leaderToken,
      body: { role: 'member' },
    });
    assert.equal(demote.status, 200);

    const remove = await api(`/api/groups/${groupId}/members/${add.data.member.id}`, {
      method: 'DELETE',
      token: leaderToken,
    });
    assert.equal(remove.status, 200);
  });
});

describe('3. Tạo bill, 3 kiểu chia, upload ảnh hóa đơn & tính công nợ chính xác', () => {
  let tokenA;
  let userA;
  let userB;
  let userC;
  let groupId;
  let createdBillId;
  let shareCode;
  let uploadedReceiptUrl;

  before(async () => {
    const a = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhanh@sv.edu.vn', password: '123456' },
    });
    tokenA = a.data.token;
    userA = a.data.user;

    const b = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'quocbao@sv.edu.vn', password: '123456' },
    });
    userB = b.data.user;

    const c = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'thaochi@sv.edu.vn', password: '123456' },
    });
    userC = c.data.user;

    const g = await api('/api/groups', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Nhóm Test Nghiệp Vụ Bill',
        member_identifiers: ['quocbao@sv.edu.vn', 'thaochi@sv.edu.vn'],
      },
    });
    groupId = g.data.group.id;
  });

  it('Bill chia đều 300.000đ cho A, B, C (A trả) -> B nợ A 100k, C nợ A 100k', async () => {
    const res = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Ví dụ 1 - Chia đều 300k',
        total_amount: 300000,
        paid_by: userA.id,
        split_type: 'equal',
        participants: [{ user_id: userA.id }, { user_id: userB.id }, { user_id: userC.id }],
      },
    });
    assert.equal(res.status, 201);
    createdBillId = res.data.bill.id;
    shareCode = res.data.bill.share_code;

    const debts = await api(`/api/groups/${groupId}/debts`, { token: tokenA });
    const bOwesA = debts.data.pairwiseDebts.find(
      (d) => d.from_user_id === userB.id && d.to_user_id === userA.id
    );
    const cOwesA = debts.data.pairwiseDebts.find(
      (d) => d.from_user_id === userC.id && d.to_user_id === userA.id
    );
    assert.equal(bOwesA.amount, 100000);
    assert.equal(cOwesA.amount, 100000);
  });

  it('Bill chia đều có số lẻ (100.000đ / 3 người) -> tổng các phần vẫn chính xác 100.000đ', async () => {
    const res = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Bill số lẻ 100k',
        total_amount: 100000,
        paid_by: userA.id,
        split_type: 'equal',
        participants: [{ user_id: userA.id }, { user_id: userB.id }, { user_id: userC.id }],
      },
    });
    assert.equal(res.status, 201);
    const sum = res.data.bill.participants.reduce((s, p) => s + p.share_amount, 0);
    assert.equal(sum, 100000);

    // Delete this temp bill so next assertions stay clean
    const del = await api(`/api/bills/${res.data.bill.id}`, { method: 'DELETE', token: tokenA });
    assert.equal(del.status, 200);
  });

  it('Bill chia tùy chỉnh 250.000đ (A: 80k, B: 70k, C: 100k, A trả) và từ chối nếu tổng không khớp', async () => {
    const bad = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Bill sai tổng',
        total_amount: 250000,
        paid_by: userA.id,
        split_type: 'exact',
        participants: [
          { user_id: userA.id, share_amount: 80000 },
          { user_id: userB.id, share_amount: 70000 },
        ],
      },
    });
    assert.equal(bad.status, 400);

    const ok = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Ví dụ 2 - Chia không đều 250k',
        total_amount: 250000,
        paid_by: userA.id,
        split_type: 'exact',
        participants: [
          { user_id: userA.id, share_amount: 80000 },
          { user_id: userB.id, share_amount: 70000 },
          { user_id: userC.id, share_amount: 100000 },
        ],
      },
    });
    assert.equal(ok.status, 201);
  });

  it('Bill chia theo phần trăm (50% / 50%, loại trừ C) kèm upload ảnh hóa đơn PNG', async () => {
    // 1x1 transparent PNG
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const fd = new FormData();
    fd.append('title', 'Bill phần trăm có ảnh');
    fd.append('total_amount', '200000');
    fd.append('paid_by', String(userB.id));
    fd.append('split_type', 'percentage');
    fd.append(
      'participants',
      JSON.stringify([
        { user_id: userA.id, share_percent: 50 },
        { user_id: userB.id, share_percent: 50 },
      ])
    );
    fd.append('receipt', new Blob([pngBytes], { type: 'image/png' }), 'test-receipt.png');

    const res = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: tokenA,
      body: fd,
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.bill.receipt_image.startsWith('/uploads/receipt-'));
    uploadedReceiptUrl = res.data.bill.receipt_image;

    // Verify image requires authentication (401 without token) and succeeds for group member (200)
    const unauthImg = await fetch(`${BASE}${uploadedReceiptUrl}`);
    assert.equal(unauthImg.status, 401);
    const authImg = await fetch(`${BASE}${uploadedReceiptUrl}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(authImg.status, 200);

    // Clean up uploaded test file
    const filePath = path.join(__dirname, '..', uploadedReceiptUrl.replace(/^\/+/, ''));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  });

  it('Xem chi tiết bill qua mã QR chia sẻ (/api/bills/share/:shareCode)', async () => {
    const res = await api(`/api/bills/share/${shareCode}`, { token: tokenA });
    assert.equal(res.status, 200);
    assert.equal(res.data.bill.id, createdBillId);
    assert.equal(res.data.is_member, true);
  });

  it('Chặn xóa thành viên đang còn công nợ, ghi nhận thanh toán giảm nợ mà không xóa bill gốc', async () => {
    // Current net:
    // From Bill 1 (300k, A pays): B owes A 100k, C owes A 100k
    // From Bill 2 (250k, A pays): B owes A 70k, C owes A 100k
    // From Bill 3 (200k, B pays, A & B 50/50): A owes B 100k
    // => Net pairwise: B owes A (170k - 100k) = 70k; C owes A = 200k

    // Trying to remove B must fail because B still owes 70k
    const blockRemove = await api(`/api/groups/${groupId}/members/${userB.id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(blockRemove.status, 400);

    // B pays A 50,000 -> B owes A 20,000
    const pay = await api(`/api/groups/${groupId}/payments`, {
      method: 'POST',
      token: tokenA,
      body: { from_user_id: userB.id, to_user_id: userA.id, amount: 50000, note: 'Trả 50k' },
    });
    assert.equal(pay.status, 201);

    const bDebt = pay.data.debts.pairwiseDebts.find(
      (d) => d.from_user_id === userB.id && d.to_user_id === userA.id
    );
    assert.equal(bDebt.amount, 20000);

    // Verify original bills were NOT deleted (still 3 bills)
    const billsRes = await api(`/api/groups/${groupId}/bills`, { token: tokenA });
    assert.equal(billsRes.data.bills.length, 3);
  });

  it('Thống kê nhóm & Dashboard trả về số liệu chính xác', async () => {
    const stats = await api(`/api/groups/${groupId}/stats`, { token: tokenA });
    assert.equal(stats.status, 200);
    assert.equal(stats.data.total_spent, 750000);
    assert.equal(stats.data.bill_count, 3);
    assert.equal(stats.data.top_spender.user_id, userA.id);
    assert.equal(stats.data.top_debtor.user_id, userC.id);

    const dash = await api('/api/dashboard', { token: tokenA });
    assert.equal(dash.status, 200);
    assert.ok(dash.data.groups.length >= 4);
  });
});

describe('4. Bảo mật chống trục lợi (Anti-Abuse Security Guards)', () => {
  let leaderToken;
  let memberToken;
  let leaderUser;
  let memberUser;
  let outsiderUser;
  let groupId;
  let memberBillId;

  before(async () => {
    const l = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhanh@sv.edu.vn', password: '123456' },
    });
    leaderToken = l.data.token;
    leaderUser = l.data.user;

    const m = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'quocbao@sv.edu.vn', password: '123456' },
    });
    memberToken = m.data.token;
    memberUser = m.data.user;

    const o = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'giahan@sv.edu.vn', password: '123456' },
    });
    outsiderUser = o.data.user;

    const g = await api('/api/groups', {
      method: 'POST',
      token: leaderToken,
      body: { name: 'Nhóm Test Bảo Mật', member_identifiers: ['quocbao@sv.edu.vn'] },
    });
    groupId = g.data.group.id;

    // Member creates and pays a 200k bill (split equally: Leader owes Member 100k)
    const b = await api(`/api/groups/${groupId}/bills`, {
      method: 'POST',
      token: memberToken,
      body: {
        title: 'Bill thành viên trả trước',
        total_amount: 200000,
        paid_by: memberUser.id,
        split_type: 'equal',
        participants: [{ user_id: leaderUser.id }, { user_id: memberUser.id }],
      },
    });
    assert.equal(b.status, 201);
    memberBillId = b.data.bill.id;
  });

  it('Chặn trưởng nhóm sửa hoặc xóa bill của thành viên khác', async () => {
    const editAttempt = await api(`/api/bills/${memberBillId}`, {
      method: 'PUT',
      token: leaderToken,
      body: {
        title: 'Bill bị sửa lén',
        total_amount: 200000,
        paid_by: leaderUser.id,
        split_type: 'equal',
        participants: [{ user_id: leaderUser.id }, { user_id: memberUser.id }],
      },
    });
    assert.equal(editAttempt.status, 403);

    const delAttempt = await api(`/api/bills/${memberBillId}`, {
      method: 'DELETE',
      token: leaderToken,
    });
    assert.equal(delAttempt.status, 403);
  });

  it('Chặn gán người ngoài nhóm khi sửa bill (PUT /api/bills/:billId)', async () => {
    const badEdit = await api(`/api/bills/${memberBillId}`, {
      method: 'PUT',
      token: memberToken,
      body: {
        title: 'Gán người ngoài nhóm',
        total_amount: 200000,
        paid_by: memberUser.id,
        split_type: 'equal',
        participants: [{ user_id: memberUser.id }, { user_id: outsiderUser.id }],
      },
    });
    assert.equal(badEdit.status, 400);
  });

  it('Chặn trưởng nhóm xóa cả nhóm khi vẫn còn công nợ chưa tất toán', async () => {
    const delGroup = await api(`/api/groups/${groupId}`, {
      method: 'DELETE',
      token: leaderToken,
    });
    assert.equal(delGroup.status, 400);
  });

  it('Thanh toán 2 chiều: người nợ tạo -> pending (chưa giảm nợ), chỉ người nhận mới xác nhận được, đã xác nhận không thể xóa', async () => {
    // Leader (debtor) records paying Member 100k -> must be pending!
    const p = await api(`/api/groups/${groupId}/payments`, {
      method: 'POST',
      token: leaderToken,
      body: {
        from_user_id: leaderUser.id,
        to_user_id: memberUser.id,
        amount: 100000,
        note: 'Chuyển khoản trả nợ',
      },
    });
    assert.equal(p.status, 201);
    assert.equal(p.data.payment.status, 'pending');

    // Debt must NOT decrease while pending
    const pendingDebt = p.data.debts.pairwiseDebts.find(
      (d) => d.from_user_id === leaderUser.id && d.to_user_id === memberUser.id
    );
    assert.equal(pendingDebt.amount, 100000);

    // Debtor cannot self-confirm
    const selfConfirm = await api(`/api/payments/${p.data.payment.id}/confirm`, {
      method: 'PATCH',
      token: leaderToken,
    });
    assert.equal(selfConfirm.status, 403);

    // Receiver (Member) confirms -> debt becomes 0
    const confirmed = await api(`/api/payments/${p.data.payment.id}/confirm`, {
      method: 'PATCH',
      token: memberToken,
    });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.data.payment.status, 'confirmed');
    assert.equal(confirmed.data.debts.pairwiseDebts.length, 0);

    // Even leader CANNOT delete a confirmed payment!
    const delConfirmed = await api(`/api/payments/${p.data.payment.id}`, {
      method: 'DELETE',
      token: leaderToken,
    });
    assert.equal(delConfirmed.status, 403);

    // Audit log recorded all actions
    const logs = await api(`/api/groups/${groupId}/audit-logs`, { token: memberToken });
    assert.equal(logs.status, 200);
    assert.ok(logs.data.logs.some((l) => l.action === 'BILL_CREATE'));
    assert.ok(logs.data.logs.some((l) => l.action === 'PAYMENT_CONFIRM'));

    // Now that all debts are 0 and no pending payments exist, leader CAN delete group
    const delGroupOk = await api(`/api/groups/${groupId}`, {
      method: 'DELETE',
      token: leaderToken,
    });
    assert.equal(delGroupOk.status, 200);
  });

  it('Chặn lộ group_invite_code & email trên link chia sẻ bill cho người ngoài nhóm', async () => {
    const oLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'giahan@sv.edu.vn', password: '123456' },
    });
    const outsiderToken = oLogin.data.token;

    // BILL-DN10 belongs to Phòng trọ 302 (Gia Hân is NOT a member)
    const res = await api('/api/bills/share/BILL-DN10', { token: outsiderToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.is_member, false);
    assert.equal(res.data.bill.group_invite_code, undefined);
    for (const p of res.data.bill.participants) {
      assert.equal(p.email, undefined);
    }
  });

  it('Chống User Enumeration qua /api/auth/users/search và chặn upload file giả mạo ảnh (magic bytes)', async () => {
    const emptySearch = await api('/api/auth/users/search', { token: leaderToken });
    assert.equal(emptySearch.status, 200);
    assert.equal(emptySearch.data.users.length, 0);

    const validSearch = await api('/api/auth/users/search?q=Minh', { token: memberToken });
    assert.equal(validSearch.status, 200);
    assert.ok(validSearch.data.users.length >= 1);
    assert.equal(validSearch.data.users[0].phone, undefined);
    assert.equal(validSearch.data.users[0].email, undefined);
    assert.ok(validSearch.data.users[0].email_masked.includes('***@'));

    // Fake image upload (HTML content disguised as image/png)
    const fd = new FormData();
    fd.append('title', 'Bill ảnh giả');
    fd.append('total_amount', '100000');
    fd.append('paid_by', String(leaderUser.id));
    fd.append('split_type', 'equal');
    fd.append('participants', JSON.stringify([{ user_id: leaderUser.id }]));
    fd.append(
      'receipt',
      new Blob([Buffer.from('<html><script>alert(1)</script></html>')], { type: 'image/png' }),
      'fake.png'
    );
    const badUpload = await api('/api/groups/1/bills', {
      method: 'POST',
      token: leaderToken,
      body: fd,
    });
    assert.equal(badUpload.status, 400);
  });

  it('V2 Hardening: chỉ trưởng nhóm được thêm thành viên trực tiếp, giới hạn số tiền tối đa & chặn đổi role người ngoài', async () => {
    // Member (not leader) cannot directly add someone to group 1 (Phòng trọ 302)
    const memberAdd = await api('/api/groups/1/members', {
      method: 'POST',
      token: memberToken,
      body: { identifier: 'giahan@sv.edu.vn' },
    });
    assert.equal(memberAdd.status, 403);

    // Reject bill exceeding 1,000,000,000 VND
    const hugeBill = await api('/api/groups/1/bills', {
      method: 'POST',
      token: leaderToken,
      body: {
        title: 'Bill vượt giới hạn',
        total_amount: 2_000_000_000,
        paid_by: leaderUser.id,
        split_type: 'equal',
        participants: [{ user_id: leaderUser.id }],
      },
    });
    assert.equal(hugeBill.status, 400);

    // Reject PATCH role for non-member user (404)
    const roleNonMember = await api(`/api/groups/1/members/${outsiderUser.id}/role`, {
      method: 'PATCH',
      token: leaderToken,
      body: { role: 'leader' },
    });
    assert.equal(roleNonMember.status, 404);
  });
});
