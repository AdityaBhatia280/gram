import React, { useState, useEffect } from 'react';
import { fetchTeamAvatar } from '../../lib/tbaApi';

interface TeamAvatarProps {
  teamNumber: string | number;
  teamName?: string;
  size?: number;
  className?: string;
  stationColor?: string;
  logoUrl?: string;
}

// Global in-memory cache for fetched team avatars/logos to prevent duplicate network calls
const clientAvatarCache: Record<string, string | null> = {
  '7503': '/radicubs-logo.png',
};

// Global in-flight request tracker
const pendingAvatarFetches: Record<string, Promise<string | null>> = {};

export function setCachedTeamAvatar(teamNumber: string | number, avatar: string | null): void {
  const clean = String(teamNumber || '').replace(/\D/g, '');
  if (clean && clean !== '7503') {
    clientAvatarCache[clean] = avatar;
  }
}

export function getCachedTeamAvatar(teamNumber: string | number): string | null | undefined {
  const clean = String(teamNumber || '').replace(/\D/g, '');
  if (clean === '7503') return '/radicubs-logo.png';
  return clientAvatarCache[clean];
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

  // Determine initial logo source: explicit prop -> 7503 logo -> client cache -> null
  const getInitialSrc = (): string | null => {
    if (logoUrl) return logoUrl;
    if (isRadicubs) return '/radicubs-logo.png';
    if (cleanNum && clientAvatarCache[cleanNum] !== undefined) {
      return clientAvatarCache[cleanNum];
    }
    return null;
  };

  const [imageSrc, setImageSrc] = useState<string | null>(getInitialSrc);
  const [imageFailed, setImageFailed] = useState<boolean>(() => {
    if (logoUrl) return false;
    if (isRadicubs) return false;
    if (cleanNum && clientAvatarCache[cleanNum] === null) return true;
    return false;
  });

  useEffect(() => {
    if (!cleanNum) {
      setImageFailed(true);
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

    // Check if already cached
    if (clientAvatarCache[cleanNum] !== undefined) {
      const cached = clientAvatarCache[cleanNum];
      if (cached) {
        setImageSrc(cached);
        setImageFailed(false);
      } else {
        setImageSrc(null);
        setImageFailed(true);
      }
      return;
    }

    // Fetch official avatar from TBA via authenticated backend endpoint
    let isSubscribed = true;

    if (!pendingAvatarFetches[cleanNum]) {
      pendingAvatarFetches[cleanNum] = fetchTeamAvatar(cleanNum);
    }

    pendingAvatarFetches[cleanNum]
      .then((avatar) => {
        clientAvatarCache[cleanNum] = avatar;
        if (isSubscribed) {
          if (avatar) {
            setImageSrc(avatar);
            setImageFailed(false);
          } else {
            setImageSrc(null);
            setImageFailed(true);
          }
        }
      })
      .catch(() => {
        clientAvatarCache[cleanNum] = null;
        if (isSubscribed) {
          setImageSrc(null);
          setImageFailed(true);
        }
      })
      .finally(() => {
        delete pendingAvatarFetches[cleanNum];
      });

    return () => {
      isSubscribed = false;
    };
  }, [cleanNum, logoUrl, isRadicubs]);

  const handleImageError = () => {
    // Under no circumstance use an external fallback image
    if (cleanNum) {
      clientAvatarCache[cleanNum] = null;
    }
    setImageSrc(null);
    setImageFailed(true);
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
        onError={handleImageError}
      />
    </div>
  );
};

