import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Users,
  Receipt,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Crown,
  QrCode,
  X,
  ChevronRight,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatVND, getCategoryLabel, GROUP_CATEGORIES } from '../utils/format';
import Avatar from '../components/Avatar';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create group modal
  const [showCreate, setShowCreate] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupCat, setGroupCat] = useState('phong_tro');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Join group by code modal
  const [showJoin, setShowJoin] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await apiFetch('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const res = await apiFetch('/api/groups', {
        method: 'POST',
        body: { name: groupName, description: groupDesc, category: groupCat },
      });
      setShowCreate(false);
      setGroupName('');
      setGroupDesc('');
      navigate(`/groups/${res.group.id}`);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    setJoinError('');
    const code = inviteCode.trim().toUpperCase();
    if (!code) return;
    setJoining(true);
    try {
      const res = await apiFetch(`/api/groups/join/${encodeURIComponent(code)}`, {
        method: 'POST',
      });
      setShowJoin(false);
      setInviteCode('');
      navigate(`/groups/${res.group.id}`);
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">Đang tải bảng điều khiển...</div>
    );
  }

  if (error) {
    return <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>;
  }

  const { summary, groups, debt_highlights, recent_bills } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Xin chào, {user?.full_name?.split(' ').slice(-2).join(' ')} 👋
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tổng quan các nhóm chi tiêu và công nợ hiện tại của bạn
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowJoin(true)}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-blue-600" />
            Nhập mã mời
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tạo nhóm mới
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Số dư ròng của bạn
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`text-2xl font-bold ${
              summary.net_balance > 0
                ? 'text-emerald-600'
                : summary.net_balance < 0
                  ? 'text-rose-600'
                  : 'text-slate-900'
            }`}
          >
            {summary.net_balance > 0 ? '+' : ''}
            {formatVND(summary.net_balance)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Trên {summary.group_count} nhóm đang tham gia
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Người khác nợ bạn
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {formatVND(summary.total_owed_to_me)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Tiền bạn đã ứng trước cho nhóm</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Bạn đang nợ
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-600">{formatVND(summary.total_i_owe)}</div>
          <div className="text-xs text-slate-500 mt-1">Cần thanh toán cho các thành viên</div>
        </div>
      </div>

      {/* Main grid: Groups + Debt highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Groups list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Nhóm của bạn ({groups.length})
            </h2>
          </div>

          {groups.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <p className="text-slate-600 font-medium">Bạn chưa tham gia nhóm chi tiêu nào.</p>
              <p className="text-sm text-slate-400 mt-1">
                Tạo nhóm mới hoặc nhập mã mời từ bạn bè để bắt đầu chia bill.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  to={`/groups/${g.id}`}
                  className="group bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-md p-5 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                        {getCategoryLabel(g.category)}
                      </span>
                      {g.my_role === 'leader' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                          <Crown className="w-3 h-3" /> Trưởng nhóm
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition text-base">
                      {g.name}
                    </h3>
                    {g.description && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{g.description}</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-end justify-between">
                    <div className="text-xs text-slate-500 space-y-0.5">
                      <div>
                        {g.member_count} thành viên · {g.bill_count} bill
                      </div>
                      <div>
                        Tổng chi: <strong className="text-slate-700">{formatVND(g.total_spent)}</strong>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Số dư của bạn</div>
                      <div
                        className={`text-sm font-bold ${
                          g.my_net_balance > 0
                            ? 'text-emerald-600'
                            : g.my_net_balance < 0
                              ? 'text-rose-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {g.my_net_balance > 0 ? '+' : ''}
                        {formatVND(g.my_net_balance)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Recent bills */}
          <div className="pt-2">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Receipt className="w-5 h-5 text-blue-600" />
              Bill mới nhất
            </h2>
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {recent_bills.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-400">Chưa có bill nào.</div>
              ) : (
                recent_bills.map((b) => (
                  <Link
                    key={b.id}
                    to={`/groups/${b.group_id}`}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={b.paid_by_name} color={b.paid_by_avatar_color} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {b.title}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {b.group_name} · {b.paid_by_name} trả · {formatDate(b.bill_date)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-slate-900">
                        {formatVND(b.total_amount)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Debt highlights sidebar */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Công nợ nổi bật</h2>
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {debt_highlights.length === 0 ? (
              <div className="p-6 text-center text-sm text-emerald-600 font-medium">
                Tuyệt vời! Bạn không còn khoản công nợ nào chưa thanh toán.
              </div>
            ) : (
              debt_highlights.map((d, idx) => {
                const iOwe = d.from_user_id === user.id;
                return (
                  <Link
                    key={`${d.group_id}-${d.from_user_id}-${d.to_user_id}-${idx}`}
                    to={`/groups/${d.group_id}?tab=debts`}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-400 truncate">{d.group_name}</div>
                      <div className="text-sm font-medium text-slate-800 mt-0.5">
                        {iOwe ? (
                          <>
                            Bạn nợ <strong className="text-slate-900">{d.to_name}</strong>
                          </>
                        ) : (
                          <>
                            <strong className="text-slate-900">{d.from_name}</strong> nợ bạn
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-sm font-bold shrink-0 ${
                        iOwe ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {formatVND(d.amount)}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Create Group Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Tạo nhóm chi tiêu mới</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-6 space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{createError}</div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tên nhóm *</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="VD: Phòng trọ 405, Nhóm đi ăn trưa..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phân loại</label>
                <select
                  value={groupCat}
                  onChange={(e) => setGroupCat(e.target.value)}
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
                <label className="block text-sm font-medium text-slate-700 mb-1">Mô tả ngắn</label>
                <textarea
                  rows={2}
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Mục đích chia chi phí của nhóm..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {creating ? 'Đang tạo...' : 'Tạo nhóm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Group Modal */}
      {showJoin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Tham gia nhóm bằng mã mời</h3>
              <button
                onClick={() => setShowJoin(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleJoinGroup} className="p-6 space-y-4">
              {joinError && (
                <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{joinError}</div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nhập mã mời nhóm
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="VD: PHONG302, CNTTK21, DALAT2026"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono uppercase outline-none focus:border-blue-500"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowJoin(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={joining}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {joining ? 'Đang tham gia...' : 'Tham gia nhóm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
