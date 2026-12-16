import { useMemo, useState } from 'react';
import { X, Upload, Receipt, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatVND } from '../utils/format';
import Avatar from './Avatar';
import ReceiptImage from './ReceiptImage';

export default function BillFormModal({ groupId, members, currentUserId, editBill, onSaved, onClose }) {
  const isEdit = Boolean(editBill);

  const [title, setTitle] = useState(editBill?.title || '');
  const [description, setDescription] = useState(editBill?.description || '');
  const [billDate, setBillDate] = useState(
    editBill?.bill_date || new Date().toISOString().slice(0, 10)
  );
  const [totalAmount, setTotalAmount] = useState(editBill?.total_amount ? String(editBill.total_amount) : '');
  const [paidBy, setPaidBy] = useState(String(editBill?.paid_by || currentUserId || members[0]?.id || ''));
  const [splitType, setSplitType] = useState(editBill?.split_type || 'equal');

  const initialSelected = () => {
    if (editBill?.participants?.length) {
      return new Set(editBill.participants.map((p) => p.user_id));
    }
    return new Set(members.map((m) => m.id));
  };
  const [selectedIds, setSelectedIds] = useState(initialSelected);

  const initialExact = () => {
    const map = {};
    if (editBill?.participants?.length) {
      for (const p of editBill.participants) {
        map[p.user_id] = String(p.share_amount);
      }
    }
    return map;
  };
  const [exactMap, setExactMap] = useState(initialExact);

  const initialPercent = () => {
    const map = {};
    if (editBill?.participants?.length) {
      for (const p of editBill.participants) {
        map[p.user_id] = p.share_percent != null ? String(p.share_percent) : '';
      }
    }
    return map;
  };
  const [percentMap, setPercentMap] = useState(initialPercent);

  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(editBill?.receipt_image || null);
  const [removeReceipt, setRemoveReceipt] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const numericTotal = Math.round(Number(totalAmount) || 0);
  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.has(m.id)),
    [members, selectedIds]
  );

  const toggleMember = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(members.map((m) => m.id)));

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptFile(file);
    setRemoveReceipt(false);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const equalSharePreview =
    selectedMembers.length > 0 && numericTotal > 0
      ? Math.round(numericTotal / selectedMembers.length)
      : 0;

  const exactSum = selectedMembers.reduce(
    (acc, m) => acc + Math.round(Number(exactMap[m.id]) || 0),
    0
  );
  const percentSum = selectedMembers.reduce(
    (acc, m) => acc + (Number(percentMap[m.id]) || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) return setError('Vui lòng nhập tên bill.');
    if (numericTotal <= 0) return setError('Tổng số tiền phải lớn hơn 0.');
    if (selectedMembers.length === 0) return setError('Chọn ít nhất 1 người tham gia bill.');

    const participants = selectedMembers.map((m) => ({
      user_id: m.id,
      share_amount: splitType === 'exact' ? Math.round(Number(exactMap[m.id]) || 0) : 0,
      share_percent: splitType === 'percentage' ? Number(percentMap[m.id]) || 0 : null,
    }));

    if (splitType === 'exact' && exactSum !== numericTotal) {
      return setError(
        `Tổng tiền chia (${formatVND(exactSum)}) chưa khớp tổng bill (${formatVND(numericTotal)}).`
      );
    }
    if (splitType === 'percentage' && Math.abs(percentSum - 100) > 0.05) {
      return setError(`Tổng tỷ lệ phần trăm phải bằng 100% (hiện tại ${percentSum.toFixed(1)}%).`);
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('bill_date', billDate);
    formData.append('total_amount', String(numericTotal));
    formData.append('paid_by', String(paidBy));
    formData.append('split_type', splitType);
    formData.append('participants', JSON.stringify(participants));
    if (receiptFile) formData.append('receipt', receiptFile);
    if (removeReceipt) formData.append('remove_receipt', 'true');

    setSubmitting(true);
    try {
      const url = isEdit ? `/api/bills/${editBill.id}` : `/api/groups/${groupId}/bills`;
      const method = isEdit ? 'PUT' : 'POST';
      await apiFetch(url, { method, body: formData });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-slate-900 text-lg">
            <Receipt className="w-5 h-5 text-blue-600" />
            <span>{isEdit ? 'Chỉnh sửa bill' : 'Tạo bill chi tiêu mới'}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tên bill <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Tiền điện tháng 12, Lẩu Kichi, Trà sữa..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tổng số tiền (VNĐ) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1000"
                step="1000"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="300000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-semibold"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Ngày phát sinh
              </label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Người thanh toán (trả trước)
              </label>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm bg-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} {m.id === currentUserId ? '(Bạn)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Kiểu chia bill
              </label>
              <select
                value={splitType}
                onChange={(e) => setSplitType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm bg-white"
              >
                <option value="equal">Chia đều giữa người tham gia</option>
                <option value="exact">Chia theo số tiền tùy chỉnh</option>
                <option value="percentage">Chia theo tỷ lệ phần trăm (%)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Mô tả / Ghi chú
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ghi chú thêm về hóa đơn..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
              />
            </div>
          </div>

          {/* Participants & Split details */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-800">
                  Người tham gia ({selectedMembers.length}/{members.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Bỏ chọn để loại trừ thành viên không tham gia bill này
                </p>
              </div>
              <button
                type="button"
                onClick={selectAll}
                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                Chọn tất cả
              </button>
            </div>

            <div className="space-y-2">
              {members.map((m) => {
                const checked = selectedIds.has(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition ${
                      checked
                        ? 'bg-white border-blue-200'
                        : 'bg-slate-100/60 border-transparent opacity-65'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(m.id)}
                        className="w-4 h-4 rounded accent-blue-600"
                      />
                      <Avatar name={m.full_name} color={m.avatar_color} size="sm" />
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {m.full_name}
                        {m.id === currentUserId ? ' (Bạn)' : ''}
                      </span>
                    </label>

                    {checked && splitType === 'equal' && (
                      <span className="text-sm font-semibold text-blue-700 shrink-0">
                        {formatVND(equalSharePreview)}
                      </span>
                    )}

                    {checked && splitType === 'exact' && (
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={exactMap[m.id] ?? ''}
                          onChange={(e) =>
                            setExactMap((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="0"
                          className="w-28 px-2.5 py-1.5 text-right text-sm rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
                        />
                        <span className="text-xs text-slate-500">đ</span>
                      </div>
                    )}

                    {checked && splitType === 'percentage' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-500">
                          {formatVND(Math.round((numericTotal * (Number(percentMap[m.id]) || 0)) / 100))}
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={percentMap[m.id] ?? ''}
                            onChange={(e) =>
                              setPercentMap((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            placeholder="0"
                            className="w-20 px-2 py-1.5 text-right text-sm rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
                          />
                          <span className="text-xs text-slate-500">%</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {splitType === 'exact' && (
              <div
                className={`mt-3 text-xs font-medium flex justify-between px-1 ${
                  exactSum === numericTotal ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                <span>Đã phân bổ: {formatVND(exactSum)}</span>
                <span>
                  {exactSum === numericTotal
                    ? 'Khớp tổng bill'
                    : `Chênh lệch: ${formatVND(numericTotal - exactSum)}`}
                </span>
              </div>
            )}

            {splitType === 'percentage' && (
              <div
                className={`mt-3 text-xs font-medium flex justify-between px-1 ${
                  Math.abs(percentSum - 100) <= 0.05 ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                <span>Tổng tỷ lệ: {percentSum.toFixed(1)}%</span>
                <span>
                  {Math.abs(percentSum - 100) <= 0.05
                    ? 'Đủ 100%'
                    : `Còn thiếu/dư: ${(100 - percentSum).toFixed(1)}%`}
                </span>
              </div>
            )}
          </div>

          {/* Receipt image upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Ảnh hóa đơn (tùy chọn)
            </label>
            {receiptPreview ? (
              <div className="relative inline-block">
                <ReceiptImage
                  src={receiptPreview}
                  alt="Hóa đơn"
                  className="max-h-48 rounded-xl border border-slate-200 object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setReceiptFile(null);
                    setReceiptPreview(null);
                    setRemoveReceipt(true);
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white shadow hover:bg-red-700 cursor-pointer"
                  title="Xóa ảnh"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-4 cursor-pointer text-sm text-slate-500 hover:text-blue-600 transition">
                <Upload className="w-4 h-4" />
                <span>Chọn ảnh chụp hóa đơn (JPG, PNG, tối đa 5MB)</span>
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {submitting ? 'Đang lưu...' : isEdit ? 'Cập nhật bill' : 'Lưu bill'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
