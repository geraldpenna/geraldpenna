interface Props {
  error?: string | null;
  loading?: boolean;
  rows?: number;
}

export function LoadingState({ error, loading, rows = 5 }: Props) {
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 9v2m0 4h.01M10.293 4.293a1 1 0 011.414 0L21 13.586V20a1 1 0 01-1 1H4a1 1 0 01-1-1v-6.414L10.293 4.293z" />
        </svg>
        <p className="text-red-400 text-sm font-medium">Error loading data</p>
        <p className="text-gray-500 text-xs font-mono">{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-8 bg-gray-800 rounded animate-pulse" style={{ opacity: 1 - i * 0.15 }} />
        ))}
      </div>
    );
  }

  return null;
}
