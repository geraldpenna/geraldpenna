import { ReactNode } from 'react';
import clsx from 'clsx';

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  status?: 'ok' | 'warn' | 'critical' | 'neutral';
}

const statusColor: Record<string, string> = {
  ok: 'text-green-400',
  warn: 'text-yellow-400',
  critical: 'text-red-400',
  neutral: 'text-blue-400',
};

export function MetricCard({ label, value, sub, icon, status = 'neutral' }: Props) {
  return (
    <div className="card flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{label}</span>
        {icon && <span className="text-gray-500">{icon}</span>}
      </div>
      <span className={clsx('text-2xl font-bold', statusColor[status])}>{value}</span>
      {sub && <span className="text-xs text-gray-500">{sub}</span>}
    </div>
  );
}
