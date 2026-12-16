export function formatVND(amount) {
  const num = Number(amount || 0);
  return `${Math.round(num).toLocaleString('vi-VN')}đ`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '';
  const str = String(dateTimeStr).replace('T', ' ').slice(0, 16);
  const [datePart, timePart] = str.split(' ');
  return `${formatDate(datePart)}${timePart ? ` ${timePart}` : ''}`;
}

export function getInitials(name) {
  if (!name) return '?';
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export const GROUP_CATEGORIES = [
  { value: 'phong_tro', label: 'Phòng trọ / KTX' },
  { value: 'di_an', label: 'Ăn uống / Cà phê' },
  { value: 'lop', label: 'Nhóm lớp / Đồ án' },
  { value: 'clb', label: 'Câu lạc bộ' },
  { value: 'du_lich', label: 'Đi chơi / Du lịch' },
  { value: 'other', label: 'Khác' },
];

export function getCategoryLabel(val) {
  return GROUP_CATEGORIES.find((c) => c.value === val)?.label || 'Khác';
}

export function getSplitTypeLabel(type) {
  if (type === 'equal') return 'Chia đều';
  if (type === 'exact') return 'Chia số tiền';
  if (type === 'percentage') return 'Chia theo %';
  return type;
}
