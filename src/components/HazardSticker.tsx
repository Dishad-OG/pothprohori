'use client';

import { stickerSvg, type HazardType } from '@/lib/hazards';

export function HazardSticker({ type, size = 56 }: { type: HazardType; size?: number }) {
  return (
    <span
      className="inline-block"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: stickerSvg(type, size) }}
    />
  );
}
