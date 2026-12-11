/**
 * Emblem-only badge: the shield, person, bridge, road and red pin from the official logo, without the
 * Bengali title/tagline that sits below them in logo.png. The source is pre-cropped to a square so
 * object-cover shows all of the emblem, crisp, with nothing cut off.
 */
export function LogoIcon({ size = 48 }: { size?: number }) {
  return (
    <span
      className="inline-block shrink-0 overflow-hidden rounded-xl bg-slate-900 ring-1 ring-black/10 dark:bg-ink-900 dark:ring-white/10"
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-icon.png"
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-cover object-top"
        draggable={false}
      />
    </span>
  );
}

/** Complete logo: shield, "পথপ্রহরী" wordmark and tagline. The lettering is white, so it sits on a navy badge in light mode. */
export function LogoFull({ className = '' }: { className?: string }) {
  return (
    <div
      className={`mx-auto w-full max-w-[360px] rounded-3xl bg-slate-900/90 p-5 shadow-xl dark:bg-transparent dark:shadow-none md:max-w-[420px] ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="পথপ্রহরী – নিরাপদ পথে, নিশ্চিত যাত্রা।"
        width={1200}
        height={1150}
        className="mx-auto h-auto w-full object-contain"
        draggable={false}
      />
    </div>
  );
}
