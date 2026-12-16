const { test, expect } = require('@playwright/test');

async function loginAsMinhAnh(page) {
  await page.goto('/auth');
  await page.getByRole('button', { name: /Nguyễn Minh Anh/ }).click();
  await expect(page).toHaveURL('/');
}

test.describe.serial('Kiểm thử giao diện E2E toàn diện — ChiaBill SV', () => {
  let createdGroupUrl;
  let createdBillShareCode;

  test('E2E-01: Đăng nhập sai báo lỗi và đăng nhập nhanh tài khoản mẫu vào Dashboard', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByText('ChiaBill SV')).toBeVisible();

    // Sai mật khẩu
    await page.getByPlaceholder('minhanh@sv.edu.vn hoặc 0901234561').fill('minhanh@sv.edu.vn');
    await page.getByPlaceholder('••••••••').fill('wrongpass');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).last().click();
    await expect(page.getByText('Email/số điện thoại hoặc mật khẩu không đúng.')).toBeVisible();

    // Đăng nhập nhanh tài khoản mẫu Nguyễn Minh Anh
    await page.getByRole('button', { name: /Nguyễn Minh Anh/ }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByText('Nhóm của bạn (3)')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Phòng trọ 302 - KTX Khu B' })).toBeVisible();
  });

  test('E2E-02: Tạo nhóm mới, kiểm tra quyền Trưởng nhóm & mở Modal QR mời nhóm', async ({ page }) => {
    await loginAsMinhAnh(page);

    await page.getByRole('button', { name: 'Tạo nhóm mới' }).click();
    await page.getByPlaceholder('VD: Phòng trọ 405, Nhóm đi ăn trưa...').fill('Nhóm E2E Kiểm Thử');
    await page.getByPlaceholder('Mục đích chia chi phí của nhóm...').fill('Kiểm thử giao diện tự động');
    await page.getByRole('button', { name: 'Tạo nhóm', exact: true }).click();

    await expect(page).toHaveURL(/\/groups\/\d+/);
    createdGroupUrl = page.url();
    await expect(page.getByRole('heading', { name: 'Nhóm E2E Kiểm Thử' })).toBeVisible();
    await expect(page.getByText('Bạn là trưởng nhóm')).toBeVisible();

    // Mở Modal QR mời nhóm
    await page.getByRole('button', { name: 'QR mời nhóm' }).click();
    await expect(page.getByText('Mời bạn bè vào "Nhóm E2E Kiểm Thử"')).toBeVisible();
    await expect(page.locator('svg').filter({ has: page.locator('path') }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Sao chép link' }).click();
    await page.locator('.fixed button').first().click();
  });

  test('E2E-03: Thêm 2 thành viên vào nhóm ở tab Thành viên', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto(createdGroupUrl);

    await page.getByRole('button', { name: /Thành viên/ }).click();

    await page.getByPlaceholder('Email hoặc SĐT sinh viên...').fill('quocbao@sv.edu.vn');
    await page.getByRole('button', { name: 'Thêm vào nhóm' }).click();
    await expect(page.getByText('Đã thêm Trần Quốc Bảo vào nhóm!')).toBeVisible();

    await page.getByPlaceholder('Email hoặc SĐT sinh viên...').fill('thaochi@sv.edu.vn');
    await page.getByRole('button', { name: 'Thêm vào nhóm' }).click();
    await expect(page.getByText('Đã thêm Lê Thảo Chi vào nhóm!')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Thành viên (3)' })).toBeVisible();
  });

  test('E2E-04: Tạo bill chia đều (300.000đ) & xem chi tiết + mở QR chia sẻ bill', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto(createdGroupUrl);

    await page.getByRole('button', { name: 'Tạo bill mới' }).click();
    await page.getByPlaceholder('VD: Tiền điện tháng 12, Lẩu Kichi, Trà sữa...').fill('Ăn trưa chia đều');
    await page.getByPlaceholder('300000').fill('300000');
    await page.getByRole('button', { name: 'Lưu bill' }).click();

    await expect(page.getByText('Ăn trưa chia đều')).toBeVisible();
    await expect(page.getByText('300.000đ').first()).toBeVisible();

    // Bấm vào bill để xem chi tiết
    await page.getByText('Ăn trưa chia đều').click();
    await expect(page.getByText('Phân bổ chi phí (3 người tham gia)')).toBeVisible();
    await expect(page.getByText('100.000đ').first()).toBeVisible();

    // Mở QR chia sẻ bill và lấy shareCode
    await page.getByRole('button', { name: 'QR chia sẻ bill' }).last().click();
    const shareInput = page.locator('input[readonly]');
    const shareUrl = await shareInput.inputValue();
    expect(shareUrl).toContain('/bill/BILL-');
    createdBillShareCode = shareUrl.split('/bill/')[1];
  });

  test('E2E-05: Tạo bill chia số tiền tùy chỉnh (250.000đ) & kiểm tra tab Công nợ + Tối ưu', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto(createdGroupUrl);

    await page.getByRole('button', { name: 'Tạo bill mới' }).click();
    await page.getByPlaceholder('VD: Tiền điện tháng 12, Lẩu Kichi, Trà sữa...').fill('Cơm tấm chia tay');
    await page.getByPlaceholder('300000').fill('250000');
    await page.locator('select').nth(1).selectOption('exact');

    // Nhập số tiền chính xác theo từng dòng tên thành viên
    const rowByMember = (name) =>
      page
        .locator('div.flex.items-center.justify-between.gap-3.rounded-xl.border')
        .filter({ hasText: name })
        .locator('input[placeholder="0"]');
    await rowByMember('Nguyễn Minh Anh').fill('80000');
    await rowByMember('Trần Quốc Bảo').fill('70000');
    await rowByMember('Lê Thảo Chi').fill('100000');
    await expect(page.getByText('Khớp tổng bill')).toBeVisible();

    await page.getByRole('button', { name: 'Lưu bill' }).click();
    await expect(page.getByText('Cơm tấm chia tay')).toBeVisible();

    // Kiểm tra tab Công nợ
    await page.getByRole('button', { name: 'Công nợ' }).click();
    await expect(page.getByText('170.000đ').first()).toBeVisible();
    await expect(page.getByText('200.000đ').first()).toBeVisible();

    // Chuyển sang chế độ Tối ưu chuyển tiền
    await page.getByRole('button', { name: /Tối ưu chuyển tiền/ }).click();
    await expect(page.getByText('200.000đ').first()).toBeVisible();
  });

  test('E2E-06: Ghi nhận thanh toán 50.000đ, kiểm tra giảm nợ & Lịch sử thanh toán', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto(`${createdGroupUrl}?tab=debts`);

    // Bấm nút Thanh toán cho khoản nợ của Trần Quốc Bảo (170.000đ)
    const baoCard = page
      .locator('div.bg-white.rounded-2xl.border')
      .filter({ hasText: 'Trần Quốc Bảo' })
      .filter({ hasText: '170.000đ' })
      .first();
    await baoCard.getByRole('button', { name: 'Thanh toán' }).click();

    await expect(page.getByText('Ghi nhận thanh toán (Đã trả)')).toBeVisible();
    await page.getByPlaceholder('50000').fill('50000');
    await page.getByRole('button', { name: 'Xác nhận đã trả' }).click();

    // Khoản nợ 170k giảm còn 120k
    await expect(page.getByText('120.000đ').first()).toBeVisible();

    // Sang tab Thanh toán kiểm tra lịch sử
    await page.getByRole('button', { name: /Thanh toán \(1\)/ }).click();
    await expect(page.getByText('50.000đ').first()).toBeVisible();

    // Bill gốc vẫn còn đủ 2 bill
    await expect(page.getByRole('button', { name: 'Bill (2)' })).toBeVisible();
  });

  test('E2E-07: Kiểm tra tab Thống kê hiển thị đúng tổng chi 550.000đ & biểu đồ', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto(`${createdGroupUrl}?tab=stats`);

    await expect(page.getByText('550.000đ').first()).toBeVisible();
    await expect(page.getByText('Người chi nhiều nhất')).toBeVisible();
    await expect(page.getByText('Người còn nợ nhiều nhất')).toBeVisible();
    await expect(page.getByText('Chi tiêu theo tháng')).toBeVisible();
  });

  test('E2E-08: Mở link chia sẻ bill (/bill/:code) và link mời nhóm (/join/PHONG302)', async ({ page }) => {
    await page.goto('/auth');
    await page.getByPlaceholder('minhanh@sv.edu.vn hoặc 0901234561').fill('giahan@sv.edu.vn');
    await page.getByPlaceholder('••••••••').fill('123456');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).last().click();
    await expect(page).toHaveURL('/');

    // Mở link chia sẻ bill
    await page.goto(`/bill/${createdBillShareCode}`);
    await expect(page.getByRole('heading', { name: 'Ăn trưa chia đều' })).toBeVisible();

    // Mở link mời nhóm PHONG302 và bấm Tham gia nhóm ngay
    await page.goto('/join/PHONG302');
    await expect(page.getByRole('heading', { name: 'Phòng trọ 302 - KTX Khu B' })).toBeVisible();
    await page.getByRole('button', { name: 'Tham gia nhóm ngay' }).click();
    await expect(page).toHaveURL(/\/groups\/\d+/);
    await expect(page.getByRole('heading', { name: 'Phòng trọ 302 - KTX Khu B' })).toBeVisible();
  });

  test('E2E-09: Cập nhật Hồ sơ cá nhân & giữ nguyên sau khi tải lại trang', async ({ page }) => {
    await loginAsMinhAnh(page);
    await page.goto('/profile');

    const bankInput = page.getByPlaceholder('VD: VCB - 1029384756 - NGUYEN MINH ANH');
    await bankInput.fill('BIDV - 2151000999 - NGUYEN MINH ANH');
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Đã cập nhật hồ sơ cá nhân thành công!')).toBeVisible();

    await page.reload();
    await expect(bankInput).toHaveValue('BIDV - 2151000999 - NGUYEN MINH ANH');
  });

  test('E2E-10: Xác nhận thanh toán 2 chiều (pending -> confirmed), ẩn nút thêm thành viên & tab Nhật ký', async ({
    page,
  }) => {
    // 1. Đăng nhập bằng Trần Quốc Bảo (thành viên thường, đang nợ Nguyễn Minh Anh 120.000đ)
    await page.goto('/auth');
    await page.getByPlaceholder('minhanh@sv.edu.vn hoặc 0901234561').fill('quocbao@sv.edu.vn');
    await page.getByPlaceholder('••••••••').fill('123456');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).last().click();
    await expect(page).toHaveURL('/');

    // 2. Thành viên thường không thấy khung Thêm thành viên trực tiếp
    await page.goto(`${createdGroupUrl}?tab=members`);
    await expect(page.getByText('Thêm thành viên trực tiếp (Trưởng nhóm)')).toHaveCount(0);

    // 3. Người nợ tạo thanh toán 20.000đ -> trạng thái Chờ xác nhận, chưa trừ nợ
    await page.goto(`${createdGroupUrl}?tab=debts`);
    const debtCard = page
      .locator('div.bg-white.rounded-2xl.border')
      .filter({ hasText: 'Trần Quốc Bảo' })
      .filter({ hasText: '120.000đ' })
      .first();
    await debtCard.getByRole('button', { name: 'Thanh toán' }).click();
    await expect(page.getByText(/Chờ xác nhận/)).toBeVisible();
    await page.getByPlaceholder('50000').fill('20000');
    await page.getByRole('button', { name: 'Xác nhận đã trả' }).click();

    // Nợ vẫn giữ nguyên 120.000đ vì chưa được người nhận xác nhận
    await expect(page.getByText('120.000đ').first()).toBeVisible();

    // Sang tab Thanh toán kiểm tra trạng thái Chờ người nhận xác nhận
    await page.getByRole('button', { name: /Thanh toán \(2\)/ }).click();
    await expect(page.getByText('Chờ người nhận xác nhận')).toBeVisible();

    // 4. Đăng xuất & đăng nhập bằng người nhận (Nguyễn Minh Anh) để bấm Xác nhận đã nhận
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL('/auth');
    await loginAsMinhAnh(page);

    await page.goto(`${createdGroupUrl}?tab=payments`);
    await page.getByRole('button', { name: 'Xác nhận đã nhận' }).click();
    await expect(page.getByText('Chờ người nhận xác nhận')).toHaveCount(0);

    // Kiểm tra công nợ đã giảm từ 120.000đ xuống 100.000đ
    await page.getByRole('button', { name: 'Công nợ' }).click();
    await expect(page.getByText('100.000đ').first()).toBeVisible();

    // 5. Kiểm tra tab Nhật ký (Audit Log)
    await page.getByRole('button', { name: 'Nhật ký' }).click();
    await expect(page.getByText('Nhật ký hoạt động minh bạch (Audit Log)')).toBeVisible();
    await expect(page.getByText('PAYMENT_CONFIRM').first()).toBeVisible();
  });

  test('E2E-11: Link chia sẻ bill cho người ngoài nhóm hiện cảnh báo bảo mật (không lộ mã mời)', async ({
    page,
  }) => {
    await page.goto('/auth');
    await page.getByPlaceholder('minhanh@sv.edu.vn hoặc 0901234561').fill('giahan@sv.edu.vn');
    await page.getByPlaceholder('••••••••').fill('123456');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).last().click();
    await expect(page).toHaveURL('/');

    await page.goto(`/bill/${createdBillShareCode}`);
    await expect(page.getByRole('heading', { name: 'Ăn trưa chia đều' })).toBeVisible();
    await expect(page.getByText(/Bạn chưa là thành viên của nhóm/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Tham gia nhóm/ })).toHaveCount(0);
  });
});
