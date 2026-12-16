import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, CheckCircle2, ArrowRight } from 'lucide-react';
import { apiFetch } from '../api/client';
import { getCategoryLabel } from '../utils/format';

export default function JoinGroupPage() {
  const { inviteCode } = useParams();
  const navigate = useNavigate();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/api/groups/invite/${encodeURIComponent(inviteCode)}`)
      .then((res) => setInfo(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [inviteCode]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      const res = await apiFetch(`/api/groups/join/${encodeURIComponent(inviteCode)}`, {
        method: 'POST',
      });
      navigate(`/groups/${res.group.id}`);
    } catch (err) {
      setError(err.message);
      setJoining(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-slate-500 text-sm">Đang kiểm tra mã mời...</div>;
  }

  if (error || !info) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="text-red-600 font-semibold">{error || 'Mã mời không hợp lệ.'}</div>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
        >
          Về trang chủ
        </Link>
      </div>
    );
  }

  const { group, is_member } = info;

  return (
    <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center space-y-5">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
        <Users className="w-7 h-7" />
      </div>

      <div>
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
          {getCategoryLabel(group.category)}
        </span>
        <h1 className="text-xl font-bold text-slate-900 mt-2">{group.name}</h1>
        {group.description && <p className="text-sm text-slate-500 mt-1">{group.description}</p>}
        <p className="text-xs text-slate-400 mt-2">
          Tạo bởi {group.creator_name} · {group.member_count} thành viên
        </p>
      </div>

      {is_member ? (
        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
            <CheckCircle2 className="w-4 h-4" /> Bạn đã là thành viên của nhóm này
          </div>
          <Link
            to={`/groups/${group.id}`}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
          >
            Mở nhóm ngay <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <button
          onClick={handleJoin}
          disabled={joining}
          className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
        >
          {joining ? 'Đang tham gia...' : 'Tham gia nhóm ngay'}
        </button>
      )}
    </div>
  );
}
