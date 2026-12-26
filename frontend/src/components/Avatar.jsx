export default function Avatar({ name, color = '#403D88', size = 36, className = '' }) {
  const initials = (name || '?').split(' ').filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('');
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0 ${className}`}
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.38 }}
      title={name}
    >
      {initials || '?'}
    </div>
  );
}
