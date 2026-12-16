import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Receipt, ArrowRight, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatDate, formatVND, getSplitTypeLabel } from '../utils/format';
import Avatar from '../components/Avatar';
import ReceiptImage from '../components/ReceiptImage';

export default function SharedBillPage() {
  const { shareCode } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/api/bills/share/${encodeURIComponent(shareCode)}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [shareCode]);

  if (loading) {
    return <div className="py-16 text-center text-slate-500 text-sm">Đang tải thông tin bill...</div>;
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="text-red-600 font-semibold">{error || 'Không tìm thấy bill.'}</div>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
        >
          Về trang chủ
        </Link>
      </div>
    );
  }

  const { bill, is_member } = data;

  return (
    <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 mb-1">
            <Receipt className="w-3.5 h-3.5" />
            Bill được chia sẻ từ nhóm {bill.group_name}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{bill.title}</h1>
          {bill.description && <p className="text-sm text-slate-500 mt-1">{bill.description}</p>}
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-bold text-blue-600">{formatVND(bill.total_amount)}</div>
          <div className="text-xs text-slate-400 mt-0.5">
            {getSplitTypeLabel(bill.split_type)} · {formatDate(bill.bill_date)}
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-50 text-sm text-slate-700">
        Người thanh toán trước: <strong>{bill.paid_by_name}</strong>
      </div>

      <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
        {bill.participants.map((p) => (
          <div key={p.user_id} className="px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Avatar name={p.full_name} color={p.avatar_color} size="sm" />
              <span className="text-sm font-medium text-slate-800">{p.full_name}</span>
            </div>
            <span className="text-sm font-semibold text-slate-900">
              {formatVND(p.share_amount)}
            </span>
          </div>
        ))}
      </div>

      {bill.receipt_image && is_member && (
        <ReceiptImage
          src={bill.receipt_image}
          alt="Ảnh hóa đơn"
          className="max-h-72 w-full object-contain rounded-xl border border-slate-200 bg-slate-50"
        />
      )}

      <div className="pt-2">
        {is_member ? (
          <Link
            to={`/groups/${bill.group_id}`}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
          >
            Xem trong nhóm {bill.group_name} <ArrowRight className="w-4 h-4" />
          </Link>
        ) : (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              Bạn chưa là thành viên của nhóm <strong>{bill.group_name}</strong>. Để bảo mật thông
              tin nhóm, hãy xin <strong>mã mời QR nhóm</strong> từ trưởng nhóm để tham gia.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
