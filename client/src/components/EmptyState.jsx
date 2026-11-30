/**
 * EmptyState.jsx
 * Shown when a list/table has no data.
 */
export default function EmptyState({ message, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
      <div className="w-12 h-12 rounded-xl bg-[#0e131b] border border-white/10 flex items-center justify-center">
        <svg className="w-6 h-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
      </div>
      {title && <h2 className="text-sm font-semibold text-white">{title}</h2>}
      {(description || message) && <p className="max-w-prose px-4 text-sm text-gray-300">{description || message}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}
