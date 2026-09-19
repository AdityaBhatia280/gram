import React from 'react';
import { TeamAvatar } from '../strategy/TeamAvatar';
import { TBATeam } from '../../types';

export interface TeamBadgeProps {
  teamNumber: string | number;
  teamName?: string;
  tbaTeams?: TBATeam[];
  avatarSize?: number;
  stationColor?: string;
  layout?: 'horizontal' | 'compact' | 'stacked' | 'pill' | 'inline';
  showName?: boolean;
  showNumber?: boolean;
  tag?: string;
  tagColor?: string;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

/**
 * Universal Team Identification Badge:
 * Always shows Logo / Avatar + Team Number (bold) + Team Name (nickname) across the entire application.
 */
export const TeamBadge: React.FC<TeamBadgeProps> = ({
  teamNumber,
  teamName,
  tbaTeams = [],
  avatarSize = 26,
  stationColor,
  layout = 'horizontal',
  showName = true,
  showNumber = true,
  tag,
  tagColor = 'bg-[#174A3A] text-white',
  className = '',
  onClick,
  title
}) => {
  const cleanNum = String(teamNumber).replace(/\D/g, '');
  
  // Resolve official nickname / name from TBA if available
  let resolvedName = teamName;
  let fullName = teamName;
  if (!resolvedName && tbaTeams && tbaTeams.length > 0) {
    const tba = tbaTeams.find(t => String(t.team_number) === cleanNum || t.key === `frc${cleanNum}`);
    if (tba) {
      resolvedName = tba.nickname || tba.name;
      fullName = tba.name || tba.nickname;
    }
  }

  if (!resolvedName) {
    resolvedName = cleanNum === '7503' ? 'Radicubs' : `Team ${cleanNum}`;
    fullName = resolvedName;
  }

  const tooltip = title || `Team ${cleanNum}${resolvedName ? `: ${resolvedName}` : ''}${fullName && fullName !== resolvedName ? ` (${fullName})` : ''}`;

  if (layout === 'pill') {
    return (
      <div
        onClick={onClick}
        title={tooltip}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] shadow-xs select-none ${
          onClick ? 'cursor-pointer hover:border-[#174A3A] dark:hover:border-[#A8C7B8] transition-colors' : ''
        } ${className}`}
      >
        <TeamAvatar
          teamNumber={cleanNum}
          teamName={resolvedName}
          size={avatarSize}
          stationColor={stationColor}
        />
        {tag && (
          <span className={`px-1 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${tagColor}`}>
            {tag}
          </span>
        )}
        {showNumber && (
          <span className="font-extrabold text-xs text-[#1F2522] dark:text-[#E7ECE9] font-mono">
            {cleanNum}
          </span>
        )}
        {showName && (
          <span className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] truncate max-w-[120px]">
            {resolvedName}
          </span>
        )}
      </div>
    );
  }

  if (layout === 'inline') {
    return (
      <span
        onClick={onClick}
        title={tooltip}
        className={`inline-flex items-center gap-1.5 align-middle select-none ${
          onClick ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''
        } ${className}`}
      >
        <TeamAvatar
          teamNumber={cleanNum}
          teamName={resolvedName}
          size={avatarSize}
          stationColor={stationColor}
        />
        {showNumber && (
          <span className="font-bold text-xs text-[#1F2522] dark:text-[#E7ECE9] font-mono">
            #{cleanNum}
          </span>
        )}
        {showName && (
          <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892] truncate max-w-[140px]">
            {resolvedName}
          </span>
        )}
      </span>
    );
  }

  if (layout === 'stacked') {
    return (
      <div
        onClick={onClick}
        title={tooltip}
        className={`flex items-center gap-2 select-none ${
          onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''
        } ${className}`}
      >
        <TeamAvatar
          teamNumber={cleanNum}
          teamName={resolvedName}
          size={avatarSize}
          stationColor={stationColor}
        />
        <div className="flex flex-col text-left leading-tight min-w-0">
          <div className="flex items-center gap-1.5">
            {tag && (
              <span className={`px-1 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${tagColor}`}>
                {tag}
              </span>
            )}
            {showNumber && (
              <span className="font-black text-sm text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
                {cleanNum}
              </span>
            )}
          </div>
          {showName && (
            <span className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] truncate max-w-[140px]">
              {resolvedName}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (layout === 'compact') {
    return (
      <div
        onClick={onClick}
        title={tooltip}
        className={`inline-flex items-center gap-1.5 select-none ${
          onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''
        } ${className}`}
      >
        <TeamAvatar
          teamNumber={cleanNum}
          teamName={resolvedName}
          size={avatarSize}
          stationColor={stationColor}
        />
        <div className="flex items-baseline gap-1 min-w-0">
          {showNumber && (
            <span className="font-bold text-xs text-[#1F2522] dark:text-[#E7ECE9] font-mono">
              {cleanNum}
            </span>
          )}
          {showName && (
            <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] truncate max-w-[110px]">
              {resolvedName}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Default: Horizontal
  return (
    <div
      onClick={onClick}
      title={tooltip}
      className={`flex items-center gap-2.5 select-none ${
        onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''
      } ${className}`}
    >
      <TeamAvatar
        teamNumber={cleanNum}
        teamName={resolvedName}
        size={avatarSize}
        stationColor={stationColor}
      />
      <div className="flex flex-col text-left leading-none min-w-0">
        <div className="flex items-center gap-1.5">
          {tag && (
            <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${tagColor}`}>
              {tag}
            </span>
          )}
          {showNumber && (
            <span className="font-black text-sm text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
              {cleanNum}
            </span>
          )}
        </div>
        {showName && (
          <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892] truncate max-w-[160px] mt-0.5">
            {resolvedName}
          </span>
        )}
      </div>
    </div>
  );
};
