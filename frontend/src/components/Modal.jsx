export default function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#1F1D2B]/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-auto card p-6`}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <h2 className="text-lg font-semibold text-ink dark:text-gray-100">{title}</h2>
          <button onClick={onClose} className="text-muted hover:text-ink dark:hover:text-white text-xl leading-none px-1">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
