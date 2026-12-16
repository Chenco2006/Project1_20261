import { useState } from 'react';
import { X, ArrowRightLeft, Landmark } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatVND } from '../utils/format';

export default function PaymentModal({ groupId, members, currentUserId, prefill, onSaved, onClose }) {
  const [fromUserId, setFromUserId] = useState(
    String(prefill?.from_user_id || members[0]?.id || '')
  );
  const [toUserId, setToUserId] = useState(
    String(prefill?.to_user_id || members[1]?.id || members[0]?.id || '')
  );
  const [amount, setAmount] = useState(prefill?.amount ? String(prefill.amount) : '');
  const [note, setNote] = useState(prefill?.note || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const receiver = members.find((m) => String(m.id) === String(toUserId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (fromUserId === toUserId) {
      return setError('Người trả và người nhận không thể giống nhau.');
    }
    const amt = Math.round(Number(amount) || 0);
    if (amt <= 0) {
      return setError('Số tiền thanh toán phải lớn hơn 0.');
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/groups/${groupId}/payments`, {
        method: 'POST',
        body: {
          from_user_id: Number(fromUserId),
          to_user_id: Number(toUserId),
          amount: amt,
          note: note.trim(),
        },
      });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
            <span>Ghi nhận thanh toán (Đã trả)</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Người trả tiền</label>
            <select
              value={fromUserId}
              onChange={(e) => setFromUserId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white outline-none focus:border-emerald-500"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Người nhận tiền</label>
            <select
              value={toUserId}
              onChange={(e) => setToUserId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white outline-none focus:border-emerald-500"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </div>

          {receiver?.bank_info && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800 flex items-start gap-2">
              <Landmark className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Thông tin nhận tiền của {receiver.full_name}:</div>
                <div className="mt-0.5 font-mono">{receiver.bank_info}</div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Số tiền thanh toán (VNĐ)
            </label>
            <input
              type="number"
              min="1000"
              step="1000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="50000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold outline-none focus:border-emerald-500"
              required
            />
            {Number(amount) > 0 && (
              <div className="text-xs text-slate-500 mt-1">
                Số tiền: <strong className="text-emerald-700">{formatVND(amount)}</strong>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Ghi chú</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Chuyển khoản VCB, trả tiền mặt..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          {Number(toUserId) === currentUserId ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-800">
              Bạn là người nhận tiền — giao dịch sẽ được <strong>xác nhận ngay</strong> và tự động
              trừ công nợ (không thể xóa sau khi xác nhận).
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-xs text-amber-800">
              Giao dịch sẽ ở trạng thái <strong>Chờ xác nhận</strong> cho đến khi{' '}
              <strong>{receiver?.full_name || 'người nhận'}</strong> bấm xác nhận đã nhận tiền.
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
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
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {submitting ? 'Đang ghi nhận...' : 'Xác nhận đã trả'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
