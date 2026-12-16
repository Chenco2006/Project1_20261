const bcrypt = require('bcryptjs');
const { db, runTransaction } = require('./db');

function seed() {
  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existing.count > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  console.log('Seeding Vietnamese student demo data...');

  const passwordHash = bcrypt.hashSync('123456', 10);

  runTransaction(() => {
    const insertUser = db.prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, bank_info, avatar_color)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const users = [
      ['Nguyễn Minh Anh', 'minhanh@sv.edu.vn', '0901234561', 'VCB - 1029384756 - NGUYEN MINH ANH', '#2563eb'],
      ['Trần Quốc Bảo', 'quocbao@sv.edu.vn', '0901234562', 'MBBank - 0901234562 - TRAN QUOC BAO', '#059669'],
      ['Lê Thảo Chi', 'thaochi@sv.edu.vn', '0901234563', 'Techcombank - 1903847561 - LE THAO CHI', '#d97706'],
      ['Phạm Đức Dũng', 'ducdung@sv.edu.vn', '0901234564', 'MoMo - 0901234564 - PHAM DUC DUNG', '#7c3aed'],
      ['Hoàng Gia Hân', 'giahan@sv.edu.vn', '0901234565', 'TPBank - 0384756192 - HOANG GIA HAN', '#e11d48'],
    ];

    const userIds = users.map((u) => {
      const info = insertUser.run(u[0], u[1], u[2], passwordHash, u[3], u[4]);
      return Number(info.lastInsertRowid);
    });

    const [anh, bao, chi, dung, han] = userIds;

    // Groups
    const insertGroup = db.prepare(
      `INSERT INTO groups (name, description, category, invite_code, created_by)
       VALUES (?, ?, ?, ?, ?)`
    );
    const insertMember = db.prepare(
      `INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)`
    );

    const g1 = Number(
      insertGroup.run(
        'Phòng trọ 302 - KTX Khu B',
        'Chi phí điện nước, internet, đồ dùng chung và ăn tối phòng 302',
        'phong_tro',
        'PHONG302',
        anh
      ).lastInsertRowid
    );
    insertMember.run(g1, anh, 'leader');
    insertMember.run(g1, bao, 'member');
    insertMember.run(g1, chi, 'member');
    insertMember.run(g1, dung, 'member');

    const g2 = Number(
      insertGroup.run(
        'Hội ăn vặt lớp CNTT K21',
        'Đi ăn lẩu, trà sữa, cà phê chạy deadline cùng nhau',
        'di_an',
        'CNTTK21',
        bao
      ).lastInsertRowid
    );
    insertMember.run(g2, bao, 'leader');
    insertMember.run(g2, anh, 'member');
    insertMember.run(g2, chi, 'member');
    insertMember.run(g2, han, 'member');

    const g3 = Number(
      insertGroup.run(
        'Trip Đà Lạt cuối kỳ',
        'Chuyến đi Đà Lạt 3 ngày 2 đêm sau thi cuối kỳ',
        'du_lich',
        'DALAT2026',
        chi
      ).lastInsertRowid
    );
    insertMember.run(g3, chi, 'leader');
    insertMember.run(g3, anh, 'member');
    insertMember.run(g3, bao, 'member');
    insertMember.run(g3, dung, 'member');
    insertMember.run(g3, han, 'member');

    // Bills
    const insertBill = db.prepare(
      `INSERT INTO bills (group_id, title, description, bill_date, total_amount, paid_by, split_type, share_code, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertParticipant = db.prepare(
      `INSERT INTO bill_participants (bill_id, user_id, share_amount, share_percent)
       VALUES (?, ?, ?, ?)`
    );

    // Group 1 bills
    const b1 = Number(
      insertBill.run(
        g1,
        'Tiền điện + nước tháng 10',
        'Chủ trọ chốt số điện 185kW và nước máy tháng 10',
        '2026-10-28',
        640000,
        anh,
        'equal',
        'BILL-DN10',
        anh
      ).lastInsertRowid
    );
    for (const u of [anh, bao, chi, dung]) {
      insertParticipant.run(b1, u, 160000, 25);
    }

    const b2 = Number(
      insertBill.run(
        g1,
        'Internet FPT tháng 11',
        'Đóng cước wifi gói sinh viên 150Mbps',
        '2026-11-05',
        240000,
        bao,
        'equal',
        'BILL-NET11',
        bao
      ).lastInsertRowid
    );
    for (const u of [anh, bao, chi, dung]) {
      insertParticipant.run(b2, u, 60000, 25);
    }

    const b3 = Number(
      insertBill.run(
        g1,
        'Đi siêu thị Co.opmart mua đồ chung',
        'Gạo, dầu ăn, nước giặt, mì gói (Dũng không ăn chung nên không tham gia)',
        '2026-11-18',
        360000,
        chi,
        'equal',
        'BILL-COOP11',
        chi
      ).lastInsertRowid
    );
    for (const u of [anh, bao, chi]) {
      insertParticipant.run(b3, u, 120000, 33.33);
    }

    const b4 = Number(
      insertBill.run(
        g1,
        'Tiền điện + nước tháng 11',
        'Tháng này bật máy lạnh nhiều hơn',
        '2026-11-30',
        720000,
        anh,
        'equal',
        'BILL-DN11',
        anh
      ).lastInsertRowid
    );
    for (const u of [anh, bao, chi, dung]) {
      insertParticipant.run(b4, u, 180000, 25);
    }

    const b5 = Number(
      insertBill.run(
        g1,
        'Đặt cơm tấm đêm ôn thi',
        'Chia đúng món mỗi người gọi',
        '2026-12-10',
        250000,
        anh,
        'exact',
        'BILL-COM12',
        anh
      ).lastInsertRowid
    );
    insertParticipant.run(b5, anh, 80000, 32);
    insertParticipant.run(b5, bao, 70000, 28);
    insertParticipant.run(b5, chi, 100000, 40);

    // Group 2 bills
    const b6 = Number(
      insertBill.run(
        g2,
        'Lẩu nướng Kichi buổi tối',
        'Liên hoan nộp xong đồ án giữa kỳ',
        '2026-11-12',
        880000,
        bao,
        'equal',
        'BILL-LAU11',
        bao
      ).lastInsertRowid
    );
    for (const u of [bao, anh, chi, han]) {
      insertParticipant.run(b6, u, 220000, 25);
    }

    const b7 = Number(
      insertBill.run(
        g2,
        'Trà sữa GongCha chạy deadline',
        'Order ShopeeFood có mã giảm giá',
        '2026-12-04',
        220000,
        han,
        'exact',
        'BILL-TS12',
        han
      ).lastInsertRowid
    );
    insertParticipant.run(b7, han, 55000, 25);
    insertParticipant.run(b7, anh, 60000, 27.27);
    insertParticipant.run(b7, bao, 50000, 22.73);
    insertParticipant.run(b7, chi, 55000, 25);

    const b8 = Number(
      insertBill.run(
        g2,
        'Cà phê Highlands làm slide thuyết trình',
        'Ngồi nguyên chiều chủ nhật',
        '2026-12-14',
        180000,
        anh,
        'equal',
        'BILL-CF12',
        anh
      ).lastInsertRowid
    );
    for (const u of [anh, bao, chi]) {
      insertParticipant.run(b8, u, 60000, 33.33);
    }

    // Group 3 bills
    const b9 = Number(
      insertBill.run(
        g3,
        'Đặt cọc Homestay Đà Lạt (2 đêm)',
        'Cọc 50% homestay nguyên căn gần chợ',
        '2026-12-02',
        1500000,
        chi,
        'equal',
        'BILL-DL01',
        chi
      ).lastInsertRowid
    );
    for (const u of [chi, anh, bao, dung, han]) {
      insertParticipant.run(b9, u, 300000, 20);
    }

    const b10 = Number(
      insertBill.run(
        g3,
        'Vé xe Phương Trang khứ hồi',
        'Đặt vé giường nằm 5 người',
        '2026-12-08',
        2500000,
        dung,
        'equal',
        'BILL-DL02',
        dung
      ).lastInsertRowid
    );
    for (const u of [chi, anh, bao, dung, han]) {
      insertParticipant.run(b10, u, 500000, 20);
    }

    // Payments ("đã trả")
    const insertPayment = db.prepare(
      `INSERT INTO payments (group_id, from_user_id, to_user_id, amount, note, paid_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    insertPayment.run(g1, bao, anh, 160000, 'Chuyển khoản tiền điện nước tháng 10', '2026-11-01 20:15:00', bao);
    insertPayment.run(g1, dung, anh, 160000, 'Trả tiền điện nước T10 qua MoMo', '2026-11-02 09:30:00', dung);
    insertPayment.run(g1, chi, anh, 100000, 'Chuyển trước một phần tiền phòng', '2026-12-05 18:45:00', chi);

    insertPayment.run(g2, anh, bao, 150000, 'Chuyển tiền lẩu Kichi', '2026-11-15 12:10:00', anh);
    insertPayment.run(g3, anh, chi, 300000, 'Đóng tiền cọc homestay Đà Lạt', '2026-12-03 14:00:00', anh);
  });

  console.log('Seed completed! Demo password for all accounts: 123456');
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
