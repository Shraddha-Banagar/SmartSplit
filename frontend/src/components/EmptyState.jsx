export default function EmptyState({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-primary/8 text-primary flex items-center justify-center mb-4 dark:bg-primary/20">
          <Icon size={22} />
        </div>
      )}
      <h3 className="text-base font-semibold text-ink dark:text-gray-100">{title}</h3>
      {subtitle && <p className="text-sm text-muted dark:text-darkmuted mt-1 max-w-sm">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
