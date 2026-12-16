import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  QrCode,
  Receipt,
  Scale,
  History,
  BarChart3,
  Users,
  Crown,
  Trash2,
  UserPlus,
  Image as ImageIcon,
  ArrowRight,
  CheckCircle2,
  Search,
  Settings,
  X,
  ShieldCheck,
  Clock,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatDateTime,
  formatVND,
  getCategoryLabel,
  getSplitTypeLabel,
  GROUP_CATEGORIES,
} from '../utils/format';
import Avatar from '../components/Avatar';
import QrModal from '../components/QrModal';
import BillFormModal from '../components/BillFormModal';
import BillDetailModal from '../components/BillDetailModal';
import PaymentModal from '../components/PaymentModal';

export default function GroupDetailPage() {
  const { groupId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const activeTab = searchParams.get('tab') || 'bills';
  const setActiveTab = (tab) => setSearchParams({ tab });

  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [debts, setDebts] = useState({ memberBalances: [], pairwiseDebts: [], simplifiedDebts: [] });
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [billSearch, setBillSearch] = useState('');
  const [debtView, setDebtView] = useState('pairwise'); // 'pairwise' | 'simplified'

  // Modals
  const [qrState, setQrState] = useState(null);
  const [showBillForm, setShowBillForm] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [detailBill, setDetailBill] = useState(null);
  const [paymentPrefill, setPaymentPrefill] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Add member
  const [memberInput, setMemberInput] = useState('');
  const [memberMsg, setMemberMsg] = useState({ type: '', text: '' });
  const [addingMember, setAddingMember] = useState(false);

  // Edit group modal
  const [showEditGroup, setShowEditGroup] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState('other');

  const loadAll = useCallback(async () => {
    try {
      setError('');
      const [gRes, bRes, pRes, sRes, aRes] = await Promise.all([
        apiFetch(`/api/groups/${groupId}`),
        apiFetch(`/api/groups/${groupId}/bills`),
        apiFetch(`/api/groups/${groupId}/payments`),
        apiFetch(`/api/groups/${groupId}/stats`),
        apiFetch(`/api/groups/${groupId}/audit-logs`),
      ]);
      setGroup(gRes.group);
      setMembers(gRes.members);
      setDebts(gRes.debts);
      setBills(bRes.bills);
      setPayments(pRes.payments);
      setStats(sRes);
      setAuditLogs(aRes.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const isLeader = group?.my_role === 'leader';

  const openGroupQr = () => {
    const url = `${window.location.origin}/join/${group.invite_code}`;
    setQrState({
      title: `Mời bạn bè vào "${group.name}"`,
      subtitle: 'Quét mã QR hoặc gửi đường dẫn bên dưới để thành viên tham gia nhóm nhanh chóng.',
      url,
      code: group.invite_code,
    });
  };

  const openBillQr = (bill) => {
    const url = `${window.location.origin}/bill/${bill.share_code}`;
    setQrState({
      title: `Chia sẻ bill "${bill.title}"`,
      subtitle: `Tổng tiền ${formatVND(bill.total_amount)} — Quét mã QR hoặc mở link để xem chi tiết bill.`,
      url,
      code: bill.share_code,
    });
  };

  const handleDeleteBill = async (bill) => {
    if (!window.confirm(`Bạn có chắc muốn xóa bill "${bill.title}"? Công nợ sẽ được tính lại tự động.`)) {
      return;
    }
    try {
      await apiFetch(`/api/bills/${bill.id}`, { method: 'DELETE' });
      setDetailBill(null);
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeletePayment = async (payment) => {
    if (!window.confirm('Hủy yêu cầu thanh toán đang chờ xác nhận này?')) return;
    try {
      await apiFetch(`/api/payments/${payment.id}`, { method: 'DELETE' });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleConfirmPayment = async (payment) => {
    try {
      await apiFetch(`/api/payments/${payment.id}/confirm`, { method: 'PATCH' });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRejectPayment = async (payment) => {
    if (!window.confirm('Từ chối xác nhận giao dịch thanh toán này?')) return;
    try {
      await apiFetch(`/api/payments/${payment.id}/reject`, { method: 'PATCH' });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setMemberMsg({ type: '', text: '' });
    if (!memberInput.trim()) return;
    setAddingMember(true);
    try {
      const res = await apiFetch(`/api/groups/${groupId}/members`, {
        method: 'POST',
        body: { identifier: memberInput.trim() },
      });
      setMemberInput('');
      setMemberMsg({ type: 'success', text: `Đã thêm ${res.member.full_name} vào nhóm!` });
      loadAll();
    } catch (err) {
      setMemberMsg({ type: 'error', text: err.message });
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (m) => {
    const isSelf = m.id === user.id;
    const msg = isSelf
      ? 'Bạn có chắc muốn rời khỏi nhóm này?'
      : `Bạn có chắc muốn xóa ${m.full_name} khỏi nhóm?`;
    if (!window.confirm(msg)) return;
    try {
      await apiFetch(`/api/groups/${groupId}/members/${m.id}`, { method: 'DELETE' });
      if (isSelf) navigate('/');
      else loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleLeader = async (m) => {
    const newRole = m.role === 'leader' ? 'member' : 'leader';
    try {
      await apiFetch(`/api/groups/${groupId}/members/${m.id}/role`, {
        method: 'PATCH',
        body: { role: newRole },
      });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const openEditGroup = () => {
    setEditName(group.name);
    setEditDesc(group.description || '');
    setEditCat(group.category || 'other');
    setShowEditGroup(true);
  };

  const handleUpdateGroup = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/groups/${groupId}`, {
        method: 'PUT',
        body: { name: editName, description: editDesc, category: editCat },
      });
      setShowEditGroup(false);
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm(`Xóa vĩnh viễn nhóm "${group.name}" cùng toàn bộ bill và lịch sử?`)) return;
    try {
      await apiFetch(`/api/groups/${groupId}`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-slate-500 text-sm">Đang tải thông tin nhóm...</div>;
  }

  if (error || !group) {
    return (
      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Quay lại trang chủ
        </Link>
        <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm">{error || 'Không tìm thấy nhóm.'}</div>
      </div>
    );
  }

  const filteredBills = bills.filter(
    (b) =>
      b.title.toLowerCase().includes(billSearch.toLowerCase()) ||
      b.paid_by_name.toLowerCase().includes(billSearch.toLowerCase())
  );

  const displayedDebts = debtView === 'simplified' ? debts.simplifiedDebts : debts.pairwiseDebts;

  const pendingPaymentsCount = payments.filter((p) => p.status === 'pending').length;

  const tabs = [
    { id: 'bills', label: `Bill (${bills.length})`, icon: Receipt },
    { id: 'debts', label: 'Công nợ', icon: Scale },
    {
      id: 'payments',
      label: `Thanh toán (${payments.length})${pendingPaymentsCount > 0 ? ` · ${pendingPaymentsCount} chờ` : ''}`,
      icon: History,
    },
    { id: 'stats', label: 'Thống kê', icon: BarChart3 },
    { id: 'members', label: `Thành viên (${members.length})`, icon: Users },
    { id: 'audit', label: 'Nhật ký', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-blue-600 transition"
      >
        <ArrowLeft className="w-4 h-4" /> Tất cả nhóm
      </Link>

      {/* Group Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                {getCategoryLabel(group.category)}
              </span>
              {isLeader && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
                  <Crown className="w-3.5 h-3.5" /> Bạn là trưởng nhóm
                </span>
              )}
              <span className="text-xs text-slate-400 font-mono">Mã mời: {group.invite_code}</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{group.name}</h1>
            {group.description && <p className="text-sm text-slate-500 mt-1">{group.description}</p>}

            <div className="flex flex-wrap items-center gap-5 mt-4 text-sm">
              <div>
                <span className="text-slate-400">Tổng chi tiêu: </span>
                <strong className="text-slate-900">{formatVND(group.total_spent)}</strong>
              </div>
              <div>
                <span className="text-slate-400">Thành viên: </span>
                <strong className="text-slate-900">{members.length}</strong>
              </div>
              <div>
                <span className="text-slate-400">Số bill: </span>
                <strong className="text-slate-900">{group.bill_count}</strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={openGroupQr}
              className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-blue-600" />
              QR mời nhóm
            </button>
            {isLeader && (
              <button
                onClick={openEditGroup}
                className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Cài đặt nhóm"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => {
                setEditingBill(null);
                setShowBillForm(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo bill mới
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 mt-6 pt-4 border-t border-slate-100 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BILLS */}
      {activeTab === 'bills' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={billSearch}
                onChange={(e) => setBillSearch(e.target.value)}
                placeholder="Tìm tên bill hoặc người trả..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {filteredBills.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <p className="text-slate-600 font-medium">Chưa có bill nào trong nhóm.</p>
              <button
                onClick={() => {
                  setEditingBill(null);
                  setShowBillForm(true);
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
              >
                + Tạo bill đầu tiên
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {filteredBills.map((b) => (
                <div
                  key={b.id}
                  onClick={() => setDetailBill(b)}
                  className="p-4 sm:px-5 hover:bg-slate-50 transition flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar name={b.paid_by_name} color={b.paid_by_avatar_color} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 truncate">{b.title}</span>
                        {b.receipt_image && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 text-[11px] font-medium shrink-0"
                            title="Có ảnh hóa đơn"
                          >
                            <ImageIcon className="w-3 h-3" /> Ảnh
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <strong>{b.paid_by_name}</strong> đã trả · {b.participants?.length || 0} người
                        tham gia · {getSplitTypeLabel(b.split_type)} · {formatDate(b.bill_date)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-base font-bold text-slate-900">
                        {formatVND(b.total_amount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBillQr(b);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                      title="QR chia sẻ bill"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEBTS */}
      {activeTab === 'debts' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Who owes whom */}
          <div className="lg:col-span-3 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">Ai nợ ai, nợ bao nhiêu</h2>
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium">
                <button
                  onClick={() => setDebtView('pairwise')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    debtView === 'pairwise' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Theo từng cặp ({debts.pairwiseDebts.length})
                </button>
                <button
                  onClick={() => setDebtView('simplified')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    debtView === 'simplified'
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Tối ưu chuyển tiền ({debts.simplifiedDebts.length})
                </button>
              </div>
            </div>

            {displayedDebts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-emerald-200 p-8 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <div className="font-semibold text-emerald-800">
                  Mọi khoản công nợ trong nhóm đã được thanh toán xong!
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedDebts.map((d, i) => (
                  <div
                    key={`${d.from_user_id}-${d.to_user_id}-${i}`}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={d.from_name} color={d.from_avatar_color} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                          <strong className="text-slate-900">{d.from_name}</strong>
                          <span className="text-slate-400 inline-flex items-center gap-1">
                            nợ <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                          <strong className="text-slate-900">{d.to_name}</strong>
                        </div>
                        {d.to_bank_info && (
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                            NH: {d.to_bank_info}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-base font-bold text-rose-600">
                        {formatVND(d.amount)}
                      </span>
                      {(d.from_user_id === user.id || d.to_user_id === user.id) && (
                        <button
                          onClick={() => {
                            setPaymentPrefill({
                              from_user_id: d.from_user_id,
                              to_user_id: d.to_user_id,
                              amount: d.amount,
                              note: `Thanh toán công nợ cho ${d.to_name}`,
                            });
                            setShowPaymentModal(true);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Thanh toán
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Net balance per member */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Số dư ròng từng thành viên</h2>
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {debts.memberBalances.map((m) => (
                <div key={m.user_id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.full_name} color={m.avatar_color} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {m.full_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Đã chi {formatVND(m.total_paid)} · Phần chịu {formatVND(m.total_share)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold ${
                        m.net_balance > 0
                          ? 'text-emerald-600'
                          : m.net_balance < 0
                            ? 'text-rose-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {m.net_balance > 0 ? '+' : ''}
                      {formatVND(m.net_balance)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {m.net_balance > 0
                        ? 'Được nhận lại'
                        : m.net_balance < 0
                          ? 'Cần trả thêm'
                          : 'Đã cân bằng'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Lịch sử thanh toán bù trừ</h2>
            <button
              onClick={() => {
                setPaymentPrefill(null);
                setShowPaymentModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ghi nhận thanh toán
            </button>
          </div>

          {payments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              Chưa có giao dịch thanh toán nào được ghi nhận.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {payments.map((p) => {
                const canCancel = p.status === 'pending' && p.created_by === user.id;
                const canConfirm = p.status === 'pending' && p.to_user_id === user.id;
                return (
                  <div
                    key={p.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={p.from_name} color={p.from_avatar_color} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-800">
                          <span>
                            <strong className="text-slate-900">{p.from_name}</strong> trả cho{' '}
                            <strong className="text-slate-900">{p.to_name}</strong>
                          </span>
                          {p.status === 'confirmed' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" /> Đã xác nhận
                            </span>
                          )}
                          {p.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                              <Clock className="w-3 h-3" /> Chờ người nhận xác nhận
                            </span>
                          )}
                          {p.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700">
                              <XCircle className="w-3 h-3" /> Đã từ chối
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatDateTime(p.paid_at)}
                          {p.note ? ` · ${p.note}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span
                        className={`text-sm font-bold ${
                          p.status === 'confirmed'
                            ? 'text-emerald-600'
                            : p.status === 'pending'
                              ? 'text-amber-600'
                              : 'text-slate-400 line-through'
                        }`}
                      >
                        {formatVND(p.amount)}
                      </span>
                      {canConfirm && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleConfirmPayment(p)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Xác nhận đã nhận
                          </button>
                          <button
                            onClick={() => handleRejectPayment(p)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold cursor-pointer"
                          >
                            Từ chối
                          </button>
                        </div>
                      )}
                      {canCancel && (
                        <button
                          onClick={() => handleDeletePayment(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Hủy yêu cầu thanh toán"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STATS */}
      {activeTab === 'stats' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500 uppercase">Tổng chi tiêu nhóm</div>
              <div className="text-2xl font-bold text-blue-600 mt-1">
                {formatVND(stats.total_spent)}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {stats.bill_count} bill · Đã thanh toán bù trừ {formatVND(stats.total_settled)}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500 uppercase">Người chi nhiều nhất</div>
              {stats.top_spender ? (
                <>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {stats.top_spender.full_name}
                  </div>
                  <div className="text-xs text-emerald-600 font-semibold mt-0.5">
                    Đã trả trước {formatVND(stats.top_spender.total_paid)}
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-400 mt-2">Chưa có dữ liệu</div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500 uppercase">
                Người còn nợ nhiều nhất
              </div>
              {stats.top_debtor ? (
                <>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {stats.top_debtor.full_name}
                  </div>
                  <div className="text-xs text-rose-600 font-semibold mt-0.5">
                    Đang nợ {formatVND(Math.abs(stats.top_debtor.net_balance))}
                  </div>
                </>
              ) : (
                <div className="text-sm text-emerald-600 font-medium mt-2">Không ai còn nợ</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Chi tiêu theo tháng</h3>
              {stats.monthly.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-slate-400">
                  Chưa có dữ liệu biểu đồ
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.monthly}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 12 }}
                        tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(val) => formatVND(val)} />
                      <Bar dataKey="total_amount" name="Tổng chi" fill="#2563eb" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">
                So sánh Đã trả vs Phần phải chịu theo thành viên
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.member_stats.map((m) => ({
                      name: m.full_name.split(' ').slice(-2).join(' '),
                      da_tra: m.total_paid,
                      phai_chiu: m.total_share,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatVND(val)} />
                    <Legend />
                    <Bar dataKey="da_tra" name="Đã trả trước" fill="#059669" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="phai_chiu" name="Phần phải chịu" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MEMBERS */}
      {activeTab === 'members' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {members.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={m.full_name} color={m.avatar_color} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 truncate">
                        {m.full_name} {m.id === user.id ? '(Bạn)' : ''}
                      </span>
                      {m.role === 'leader' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                          <Crown className="w-3 h-3" /> Trưởng nhóm
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {m.email} {m.phone ? `· ${m.phone}` : ''}
                    </div>
                    {m.bank_info && (
                      <div className="text-[11px] text-slate-400 font-mono truncate">
                        {m.bank_info}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isLeader && m.id !== user.id && (
                    <button
                      onClick={() => handleToggleLeader(m)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-amber-50 text-xs font-medium text-slate-600 hover:text-amber-700 cursor-pointer"
                    >
                      {m.role === 'leader' ? 'Hạ quyền' : 'Cấp trưởng nhóm'}
                    </button>
                  )}
                  {(isLeader || m.id === user.id) && (
                    <button
                      onClick={() => handleRemoveMember(m)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      {m.id === user.id ? 'Rời nhóm' : 'Xóa'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            {isLeader && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  Thêm thành viên trực tiếp (Trưởng nhóm)
                </h3>
                <form onSubmit={handleAddMember} className="space-y-2.5">
                  <input
                    type="text"
                    value={memberInput}
                    onChange={(e) => setMemberInput(e.target.value)}
                    placeholder="Email hoặc SĐT sinh viên..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
                    required
                  />
                  {memberMsg.text && (
                    <div
                      className={`text-xs p-2.5 rounded-lg ${
                        memberMsg.type === 'success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {memberMsg.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    {addingMember ? 'Đang thêm...' : 'Thêm vào nhóm'}
                  </button>
                </form>
                <p className="text-[11px] text-slate-400">
                  Gợi ý thử với dữ liệu mẫu: giahan@sv.edu.vn, ducdung@sv.edu.vn
                </p>
              </div>
            )}

            <div className="bg-blue-50 rounded-2xl border border-blue-100 p-5 space-y-3">
              <h3 className="font-bold text-blue-900 text-sm">Mời nhanh bằng QR / Link</h3>
              <p className="text-xs text-blue-700">
                Bạn bè chỉ cần quét mã QR hoặc nhập mã <strong>{group.invite_code}</strong> để tự
                động tham gia nhóm.
              </p>
              <button
                onClick={openGroupQr}
                className="w-full py-2 rounded-xl bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Mở mã QR mời nhóm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              Nhật ký hoạt động minh bạch (Audit Log)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mọi thao tác tạo/sửa/xóa bill, thanh toán và thay đổi thành viên đều được ghi nhận tự
              động và không thể chỉnh sửa.
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              Chưa có lịch sử hoạt động nào được ghi nhận.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={log.actor_name} color={log.actor_avatar_color} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm text-slate-800">
                        <strong className="text-slate-900">{log.actor_name}</strong> · {log.summary}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {formatDateTime(log.created_at)}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-mono shrink-0">
                    {log.action}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {qrState && <QrModal {...qrState} onClose={() => setQrState(null)} />}

      {showBillForm && (
        <BillFormModal
          groupId={group.id}
          members={members}
          currentUserId={user.id}
          editBill={editingBill}
          onSaved={() => {
            setShowBillForm(false);
            setEditingBill(null);
            loadAll();
          }}
          onClose={() => {
            setShowBillForm(false);
            setEditingBill(null);
          }}
        />
      )}

      {detailBill && (
        <BillDetailModal
          bill={detailBill}
          canModify={detailBill.created_by === user.id || detailBill.paid_by === user.id}
          onShareQr={(b) => openBillQr(b)}
          onEdit={(b) => {
            setDetailBill(null);
            setEditingBill(b);
            setShowBillForm(true);
          }}
          onDelete={handleDeleteBill}
          onClose={() => setDetailBill(null)}
        />
      )}

      {showPaymentModal && (
        <PaymentModal
          groupId={group.id}
          members={members}
          currentUserId={user.id}
          prefill={paymentPrefill}
          onSaved={() => {
            setShowPaymentModal(false);
            setPaymentPrefill(null);
            loadAll();
          }}
          onClose={() => {
            setShowPaymentModal(false);
            setPaymentPrefill(null);
          }}
        />
      )}

      {showEditGroup && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Cài đặt nhóm</h3>
              <button
                onClick={() => setShowEditGroup(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateGroup} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tên nhóm *</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phân loại</label>
                <select
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white outline-none focus:border-blue-500"
                >
                  {GROUP_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleDeleteGroup}
                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Xóa nhóm này
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditGroup(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
                  >
                    Lưu
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
