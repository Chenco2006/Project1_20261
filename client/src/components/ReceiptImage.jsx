import { useEffect, useState } from 'react';
import { getToken } from '../api/client';

export default function ReceiptImage({ src, alt = 'Ảnh hóa đơn', className = '' }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return;
    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setBlobUrl(src);
      return;
    }

    let revoked = false;
    let objectUrl = null;
    const token = getToken();

    fetch(src, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Image fetch failed');
        return res.blob();
      })
      .then((blob) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!revoked) setFailed(true);
      });

    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (!src || failed) return null;
  if (!blobUrl) {
    return (
      <div className="h-32 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-400">
        Đang tải ảnh hóa đơn...
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
}
