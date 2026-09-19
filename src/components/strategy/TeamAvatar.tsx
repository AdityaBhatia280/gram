import React, { useState, useEffect, useRef } from 'react';
import { fetchTeamAvatar } from '../../lib/tbaApi';

interface TeamAvatarProps {
  teamNumber: string | number;
  teamName?: string;
  size?: number;
  className?: string;
  stationColor?: string;
  logoUrl?: string;
}

// Global in-memory cache for fetched team avatars/logos
const clientAvatarCache: Record<string, string | null> = {
  '7503': '/radicubs-logo.png',
};

// Global cross-component notification listeners
const avatarListeners: Record<string, Set<(url: string | null) => void>> = {};

function notifyListeners(teamNum: string, url: string | null) {
  if (avatarListeners[teamNum]) {
    avatarListeners[teamNum].forEach((cb) => {
      try {
        cb(url);
      } catch {}
    });
  }
}

export function setCachedTeamAvatar(teamNumber: string | number, avatar: string | null): void {
  const clean = String(teamNumber || '').replace(/\D/g, '');
  if (!clean || clean === '7503') return;
  clientAvatarCache[clean] = avatar;
  if (typeof window !== 'undefined') {
    try {
      if (avatar) {
        sessionStorage.setItem(`frc_avatar_${clean}`, avatar);
      }
      window.dispatchEvent(new CustomEvent('frc-avatar-updated', { detail: { teamNumber: clean, avatar } }));
    } catch {}
  }
  notifyListeners(clean, avatar);
}

export function getCachedTeamAvatar(teamNumber: string | number): string | null | undefined {
  const clean = String(teamNumber || '').replace(/\D/g, '');
  if (clean === '7503') return '/radicubs-logo.png';
  if (clientAvatarCache[clean] !== undefined) {
    return clientAvatarCache[clean];
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = sessionStorage.getItem(`frc_avatar_${clean}`);
      if (stored) {
        clientAvatarCache[clean] = stored;
        return stored;
      }
    } catch {}
  }
  return undefined;
}

export const TeamAvatar: React.FC<TeamAvatarProps> = ({
  teamNumber,
  teamName,
  size = 28,
  className = '',
  stationColor = '#174A3A',
  logoUrl
}) => {
  const cleanNum = String(teamNumber || '').replace(/\D/g, '');
  const isRadicubs = cleanNum === '7503';

  const getSource = (): string | null => {
    if (logoUrl) return logoUrl;
    if (isRadicubs) return '/radicubs-logo.png';
    if (!cleanNum) return null;
    const cached = getCachedTeamAvatar(cleanNum);
    if (cached !== undefined) return cached;
    // Primary URL is our backend proxy which avoids browser 403 Cloudflare blocks
    return `/api/tba/avatar/${cleanNum}.png`;
  };

  const [imageSrc, setImageSrc] = useState<string | null>(getSource);
  const [imageFailed, setImageFailed] = useState<boolean>(() => {
    if (logoUrl || isRadicubs) return false;
    if (!cleanNum) return true;
    const cached = getCachedTeamAvatar(cleanNum);
    return cached === null;
  });

  const triedFallbackRef = useRef(false);

  // Synchronize across components when avatar is cached or updated
  useEffect(() => {
    if (!cleanNum || isRadicubs) return;

    const listener = (url: string | null) => {
      if (url) {
        setImageSrc(url);
        setImageFailed(false);
      } else if (url === null) {
        setImageFailed(true);
      }
    };

    if (!avatarListeners[cleanNum]) {
      avatarListeners[cleanNum] = new Set();
    }
    avatarListeners[cleanNum].add(listener);

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ teamNumber: string; avatar: string | null }>;
      if (customEvent.detail?.teamNumber === cleanNum) {
        listener(customEvent.detail.avatar);
      }
    };

    window.addEventListener('frc-avatar-updated', handleCustomEvent);

    return () => {
      avatarListeners[cleanNum]?.delete(listener);
      window.removeEventListener('frc-avatar-updated', handleCustomEvent);
    };
  }, [cleanNum, isRadicubs]);

  // Handle props change (e.g. teamNumber or logoUrl changed)
  useEffect(() => {
    triedFallbackRef.current = false;
    if (!cleanNum) {
      setImageFailed(true);
      setImageSrc(null);
      return;
    }

    if (logoUrl) {
      setImageSrc(logoUrl);
      setImageFailed(false);
      return;
    }

    if (isRadicubs) {
      setImageSrc('/radicubs-logo.png');
      setImageFailed(false);
      return;
    }

    const currentCached = getCachedTeamAvatar(cleanNum);
    if (currentCached) {
      setImageSrc(currentCached);
      setImageFailed(false);
      return;
    }
    if (currentCached === null) {
      setImageFailed(true);
      return;
    }

    setImageSrc(`/api/tba/avatar/${cleanNum}.png`);
    setImageFailed(false);
  }, [cleanNum, logoUrl, isRadicubs]);

  const handleImageLoad = () => {
    if (imageSrc && cleanNum && !isRadicubs) {
      setCachedTeamAvatar(cleanNum, imageSrc);
    }
    setImageFailed(false);
  };

  const handleImageError = () => {
    if (!cleanNum || isRadicubs || logoUrl) {
      setImageFailed(true);
      return;
    }

    if (!triedFallbackRef.current) {
      triedFallbackRef.current = true;
      // Try direct TBA media API base64 payload as fallback
      fetchTeamAvatar(cleanNum)
        .then((apiAvatar) => {
          if (apiAvatar) {
            setImageSrc(apiAvatar);
            setImageFailed(false);
            setCachedTeamAvatar(cleanNum, apiAvatar);
          } else {
            setCachedTeamAvatar(cleanNum, null);
            setImageFailed(true);
          }
        })
        .catch(() => {
          setCachedTeamAvatar(cleanNum, null);
          setImageFailed(true);
        });
    } else {
      setCachedTeamAvatar(cleanNum, null);
      setImageFailed(true);
    }
  };

  // If no image available or image load failed, render the clean, sharp FRC Team Monogram Badge
  if (imageFailed || !imageSrc) {
    const fontSize = size <= 24 ? 'text-[9px]' : size <= 32 ? 'text-[11px]' : 'text-xs';
    
    return (
      <div 
        className={`shrink-0 rounded-lg flex flex-col items-center justify-center font-mono font-black text-white shadow-xs border border-white/20 select-none overflow-hidden transition-transform ${className}`}
        style={{ 
          width: size, 
          height: size, 
          backgroundColor: stationColor || '#174A3A' 
        }}
        title={`Team ${cleanNum}${teamName ? `: ${teamName}` : ''}`}
      >
        <span className={`${fontSize} leading-none font-extrabold tracking-tight px-0.5 text-center`}>
          {cleanNum || '—'}
        </span>
      </div>
    );
  }

  return (
    <div 
      className={`shrink-0 rounded-lg overflow-hidden bg-white/10 dark:bg-black/40 border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      title={`Team ${cleanNum}${teamName ? `: ${teamName}` : ''}`}
    >
      <img
        src={imageSrc}
        alt={`Team ${cleanNum}${isRadicubs ? ' Radicubs' : ''}`}
        className="w-full h-full object-contain select-none"
        referrerPolicy="no-referrer"
        onLoad={handleImageLoad}
        onError={handleImageError}
        loading="lazy"
      />
    </div>
  );
};
