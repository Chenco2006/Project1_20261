import { X, QrCode, Pencil, Trash2, Calendar, User, Receipt } from 'lucide-react';
import { formatDate, formatVND, getSplitTypeLabel } from '../utils/format';
import Avatar from './Avatar';

export default function BillDetailModal({
  bill,
  canModify,
  onShareQr,
  onEdit,
  onDelete,
  onClose,
}) {
  if (!bill) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Receipt className="w-5 h-5 text-blue-600" />
            <span>Chi tiết bill</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900">{bill.title}</h3>
              {bill.description && <p className="text-sm text-slate-500 mt-1">{bill.description}</p>}
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-bold text-blue-600">{formatVND(bill.total_amount)}</div>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                {getSplitTypeLabel(bill.split_type)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5 text-sm">
            <div className="flex items-center gap-2 text-slate-600">
              <User className="w-4 h-4 text-slate-400" />
              <span>
                Người trả: <strong className="text-slate-900">{bill.paid_by_name}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>
                Ngày: <strong className="text-slate-900">{formatDate(bill.bill_date)}</strong>
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-800 mb-2.5">
              Phân bổ chi phí ({bill.participants?.length || 0} người tham gia)
            </h4>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
              {bill.participants?.map((p) => {
                const isPayer = p.user_id === bill.paid_by;
                return (
                  <div key={p.user_id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={p.full_name} color={p.avatar_color} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800 truncate">
                          {p.full_name}
                          {isPayer && (
                            <span className="ml-1.5 text-[11px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                              Đã trả bill
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {isPayer
                            ? 'Không nợ chính mình'
                            : `Nợ ${bill.paid_by_name}`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {formatVND(p.share_amount)}
                      </div>
                      {p.share_percent != null && (
                        <div className="text-[11px] text-slate-400">{p.share_percent}%</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {bill.receipt_image && (
            <div>
              <h4 className="text-sm font-semibold text-slate-800 mb-2">Ảnh hóa đơn đính kèm</h4>
              <a href={bill.receipt_image} target="_blank" rel="noreferrer">
                <img
                  src={bill.receipt_image}
                  alt="Ảnh hóa đơn"
                  className="max-h-72 w-full object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
              </a>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <button
            onClick={() => onShareQr(bill)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-blue-600" />
            QR chia sẻ bill
          </button>

          {canModify && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onEdit(bill)}
                className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                Sửa
              </button>
              <button
                onClick={() => onDelete(bill)}
                className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Xóa
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
