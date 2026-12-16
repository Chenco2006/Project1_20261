import { getInitials } from '../utils/format';

export default function Avatar({ name, color = '#2563eb', size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
        ? 'w-11 h-11 text-base'
        : 'w-9 h-9 text-sm';

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center text-white font-semibold shrink-0 select-none`}
      style={{ backgroundColor: color }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
