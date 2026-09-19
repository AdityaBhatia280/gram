import React, { useState, useEffect } from 'react';

interface TeamAvatarProps {
  teamNumber: string | number;
  teamName?: string;
  size?: number;
  className?: string;
  stationColor?: string;
}

// In-memory cache for verified team avatars
const avatarCache: Record<string, string | null> = {
  '7503': '/Radicubs%20Robotics.png'
};

export const TeamAvatar: React.FC<TeamAvatarProps> = ({
  teamNumber,
  teamName,
  size = 28,
  className = '',
  stationColor = '#174A3A'
}) => {
  const cleanNum = String(teamNumber).replace(/\D/g, '');
  const isRadicubs = cleanNum === '7503';

  const [avatarSrc, setAvatarSrc] = useState<string | null>(() => {
    if (isRadicubs) return '/Radicubs%20Robotics.png';
    return avatarCache[cleanNum] || null;
  });
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    if (!cleanNum) {
      setHasError(true);
      return;
    }

    if (isRadicubs) {
      setAvatarSrc('/Radicubs%20Robotics.png');
      setHasError(false);
      return;
    }

    if (avatarCache[cleanNum] !== undefined) {
      if (avatarCache[cleanNum]) {
        setAvatarSrc(avatarCache[cleanNum]);
        setHasError(false);
      } else {
        setAvatarSrc(null);
        setHasError(true);
      }
      return;
    }

    let isMounted = true;
    // Fetch verified official avatar media from TBA proxy
    (async () => {
      try {
        const res = await fetch(`/api/tba/team/frc${cleanNum}/avatar`);
        if (res.ok) {
          const data = await res.json();
          if (data?.avatar && isMounted) {
            avatarCache[cleanNum] = data.avatar;
            setAvatarSrc(data.avatar);
            setHasError(false);
            return;
          }
        }
      } catch {
        // Fall back to clean team number badge emblem
      }
      if (isMounted) {
        avatarCache[cleanNum] = null;
        setAvatarSrc(null);
        setHasError(true);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [cleanNum, isRadicubs]);

  if (hasError || !avatarSrc) {
    // Sharp, modern FRC Team Number Monogram Badge
    return (
      <div 
        className={`shrink-0 rounded-md flex items-center justify-center font-mono font-black text-white shadow-xs border border-white/20 select-none overflow-hidden ${className}`}
        style={{ 
          width: size, 
          height: size, 
          backgroundColor: stationColor || '#174A3A' 
        }}
        title={`Team ${cleanNum}${teamName ? `: ${teamName}` : ''}`}
      >
        <span className="text-[10px] leading-none font-bold tracking-tight px-0.5">
          {cleanNum.length > 4 ? cleanNum.slice(0, 3) : cleanNum}
        </span>
      </div>
    );
  }

  return (
    <div 
      className={`shrink-0 rounded-md overflow-hidden bg-white/10 dark:bg-black/40 border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      title={`Team ${cleanNum}${teamName ? `: ${teamName}` : ''}`}
    >
      <img
        src={avatarSrc}
        alt={`Team ${cleanNum}${isRadicubs ? ' Radicubs' : ''}`}
        className="w-full h-full object-contain select-none"
        referrerPolicy="no-referrer"
        onError={() => {
          if (!isRadicubs) {
            avatarCache[cleanNum] = null;
            setAvatarSrc(null);
            setHasError(true);
          }
        }}
      />
    </div>
  );
};

