import React from 'react';
import type { ConnectionStatus } from '../../lib/socket';
import { useI18n } from '../../lib/i18nContext';

interface ConnectionBadgeProps {
  status: ConnectionStatus;
  className?: string;
}

/** Real-time boardroom link indicator: ● 보드룸 연결됨 / 재연결 중… */
export const ConnectionBadge: React.FC<ConnectionBadgeProps> = ({ status, className = '' }) => {
  const { t } = useI18n();
  const label =
    status === 'live'
      ? t.conn.live
      : status === 'compat'
        ? t.conn.compat
        : status === 'connecting'
          ? t.conn.connecting
          : t.conn.offline;
  const isUp = status === 'live' || status === 'compat';

  return (
    <span
      id="connection-badge"
      data-status={status}
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11.5px] font-semibold border whitespace-nowrap ${
        isUp
          ? 'bg-white text-[#1c1917] border-[rgba(28,25,23,0.1)]'
          : 'bg-[#fff6f1] text-[#b4532f] border-[rgba(217,107,67,0.3)]'
      } ${className}`}
    >
      {isUp ? (
        <span className="live-dot" />
      ) : (
        <span className="w-[7px] h-[7px] rounded-full bg-[#d96b43] animate-pulse" />
      )}
      {label}
    </span>
  );
};
