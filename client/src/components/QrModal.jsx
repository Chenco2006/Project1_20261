import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, QrCode } from 'lucide-react';

export default function QrModal({ title, subtitle, url, code, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <QrCode className="w-5 h-5 text-blue-600" />
            <span>{title}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          {subtitle && <p className="text-sm text-slate-500 mb-5">{subtitle}</p>}

          <div className="p-4 bg-white rounded-2xl border-2 border-slate-100 shadow-sm mb-4">
            <QRCodeSVG value={url} size={200} level="M" includeMargin />
          </div>

          {code && (
            <div className="mb-4 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 text-sm font-mono font-semibold tracking-wider">
              Mã: {code}
            </div>
          )}

          <div className="w-full flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2">
            <input
              type="text"
              readOnly
              value={url}
              className="flex-1 bg-transparent text-xs text-slate-600 outline-none px-2 truncate"
            />
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép' : 'Sao chép link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
