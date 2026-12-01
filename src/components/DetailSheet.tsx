import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * The one pattern for every detail view on the site: a bottom sheet on phones and a side sheet from
 * 768px, with the same controls everywhere — "← Back to …" at the top and bottom, ‹ › to step through
 * the list, Esc to close, ←/→ to step. A modal sheet dims the page, keeps focus inside and stops the
 * page behind from scrolling; a non-modal one (the character inspector, the map on phones) leaves the
 * page usable around it.
 */

/** Subscribe to a media query (e.g. '(min-width: 1024px)'). */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/** Esc and ←/→ for a detail view; ignored while typing in a field. */
export function useDetailKeys(onClose: (() => void) | null, onPrev?: (() => void) | null, onNext?: (() => void) | null) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || typing(e.target)) return;
      if (e.key === 'Escape' && onClose) {
        // Leave Esc to an open Bible-verse pop-up first.
        if (document.querySelector('[data-popover-open]')) return;
        onClose();
      } else if (e.key === 'ArrowLeft' && onPrev) onPrev();
      else if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, onPrev, onNext]);
}

const navBtn = 'focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rule hover:border-ink/50 disabled:opacity-30';

/** The shared top row: Back, a short title, "3 of 12", ‹ ›. Used by sheets and by inline explorers. */
export function DetailHeader({
  backLabel,
  onBack,
  title,
  position,
  onPrev,
  onNext,
  prevLabel = 'Previous',
  nextLabel = 'Next',
  backRef,
  className = '',
}: {
  backLabel?: string;
  onBack?: () => void;
  title?: ReactNode;
  position?: string;
  onPrev?: (() => void) | null;
  onNext?: (() => void) | null;
  prevLabel?: string;
  nextLabel?: string;
  backRef?: RefObject<HTMLButtonElement>;
  className?: string;
}) {
  // On narrow phones "Question 2 of 10" shortens to "2 of 10", so ‹ › always stay on screen.
  const pos = position?.match(/^(.*?)(\d[\d,]*\s+of\s+\d[\d,]*.*)$/);
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {onBack && (
        <button
          ref={backRef}
          onClick={onBack}
          title={`${backLabel ?? 'Back'} (Esc)`}
          className="focus-ring inline-flex min-h-9 min-w-0 items-center gap-1.5 rounded-full bg-ink px-3.5 font-sans text-[13.5px] font-medium text-paper active:opacity-80"
        >
          <ArrowLeft size={16} className="shrink-0" aria-hidden />
          <span className="truncate">{backLabel ?? 'Back'}</span>
        </button>
      )}
      <span className="min-w-0 flex-1 font-sans text-[12.5px] leading-tight text-ink-soft"><span className="hidden sm:inline">{title}</span></span>
      {position && (
        <span className="shrink-0 whitespace-nowrap font-sans text-[12.5px] tabular-nums text-ink-soft">
          {pos && pos[1] ? (
            <>
              <span className="hidden min-[440px]:inline">{pos[1]}</span>
              {pos[2]}
            </>
          ) : (
            position
          )}
        </span>
      )}
      {(onPrev !== undefined || onNext !== undefined) && (
        <span className="flex shrink-0 gap-1">
          <button onClick={onPrev ?? undefined} disabled={!onPrev} aria-label={prevLabel} title={`${prevLabel} (←)`} className={navBtn}>
            <ChevronLeft size={17} aria-hidden />
          </button>
          <button onClick={onNext ?? undefined} disabled={!onNext} aria-label={nextLabel} title={`${nextLabel} (→)`} className={navBtn}>
            <ChevronRight size={17} aria-hidden />
          </button>
        </span>
      )}
    </div>
  );
}

const WIDTH = { md: 'md:max-w-[28rem]', lg: 'md:max-w-[32rem]', xl: 'md:max-w-[40rem]' } as const;

export function DetailSheet({
  label,
  labelledBy,
  backLabel,
  onClose,
  title,
  position,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  modal = true,
  width = 'md',
  phoneHeight = 88,
  footer = true,
  children,
}: {
  /** Accessible name, or labelledBy pointing at the sheet's own heading. */
  label?: string;
  labelledBy?: string;
  backLabel: string;
  onClose: () => void;
  title?: ReactNode;
  position?: string;
  onPrev?: (() => void) | null;
  onNext?: (() => void) | null;
  prevLabel?: string;
  nextLabel?: string;
  modal?: boolean;
  width?: keyof typeof WIDTH;
  /** Height cap on phones, in % of the screen. */
  phoneHeight?: number;
  footer?: boolean;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [returnTo] = useState(() => document.activeElement as HTMLElement | null);

  useDetailKeys(onClose, onPrev, onNext);

  // Focus Back when opened; give focus back to whatever opened the sheet when it closes.
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true });
    return () => {
      if (returnTo && document.contains(returnTo)) returnTo.focus({ preventScroll: true });
    };
  }, [returnTo]);

  // A new item starts at its top.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [title, position, children]);

  // Modal: the page behind stays put, and Tab stays inside the sheet.
  useEffect(() => {
    if (!modal) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panelRef.current) return;
      const f = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select, input, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0],
        last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', trap);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener('keydown', trap);
    };
  }, [modal]);

  /* Phones: drag the sheet down to close it, by the handle, the top bar, or the content once it is
     scrolled to the top. Let go past a third of its height (or flick it) and it closes; otherwise
     it springs back. */
  const md = useMedia('(min-width: 768px)');
  const shadeRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; dy: number; lastY: number; lastT: number; v: number } | null>(null);
  const closing = useRef(false);
  const place = (y: number, animate: boolean) => {
    const p = panelRef.current;
    if (!p) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = animate && !still ? 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
    p.style.transition = t;
    p.style.transform = y ? `translateY(${y}px)` : '';
    if (shadeRef.current) {
      shadeRef.current.style.transition = animate && !still ? 'opacity 220ms ease-out' : 'none';
      shadeRef.current.style.opacity = String(Math.max(0, 1 - y / (p.offsetHeight || 1)));
    }
  };
  const dragStart = (y: number) => {
    if (closing.current) return;
    drag.current = { y0: y, dy: 0, lastY: y, lastT: performance.now(), v: 0 };
  };
  const dragMove = (y: number) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    d.v = (y - d.lastY) / Math.max(1, now - d.lastT);
    d.lastY = y;
    d.lastT = now;
    d.dy = Math.max(0, y - d.y0);
    place(d.dy, false);
  };
  /** Returns true if the sheet moved (so a tap can be told apart from a drag). */
  const dragEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return false;
    const h = panelRef.current?.offsetHeight ?? 0;
    if (d.dy > h / 3 || (d.v > 0.5 && d.dy > 24)) {
      closing.current = true;
      place(h, true);
      window.setTimeout(onClose, 200);
    } else place(0, true);
    return d.dy > 4;
  };
  const pointerDrag = (onTap?: () => void) => ({
    onPointerDown: (e: RPointerEvent) => {
      if (md || e.button !== 0 || (e.target as HTMLElement).closest('button:not([data-grip]), a, select, input')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStart(e.clientY);
    },
    onPointerMove: (e: RPointerEvent) => drag.current && dragMove(e.clientY),
    onPointerUp: () => {
      if (!drag.current) return;
      if (!dragEnd() && onTap) onTap();
    },
    onPointerCancel: () => dragEnd(),
  });

  // The content: a downward pull while it is scrolled to the top drags the sheet instead.
  useEffect(() => {
    const b = bodyRef.current;
    if (md || !b) return;
    let startY: number | null = null;
    let active = false;
    const ts = (e: TouchEvent) => {
      startY = b.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      active = false;
    };
    const tm = (e: TouchEvent) => {
      if (startY === null) return;
      const y = e.touches[0].clientY;
      if (!active) {
        if (y - startY > 8 && b.scrollTop <= 0) {
          active = true;
          dragStart(y);
        } else if (y < startY) {
          startY = null; // scrolling up through the content
          return;
        } else return;
      }
      e.preventDefault();
      dragMove(y);
    };
    const te = () => {
      if (active) dragEnd();
      startY = null;
      active = false;
    };
    b.addEventListener('touchstart', ts, { passive: true });
    b.addEventListener('touchmove', tm, { passive: false });
    b.addEventListener('touchend', te);
    b.addEventListener('touchcancel', te);
    return () => {
      b.removeEventListener('touchstart', ts);
      b.removeEventListener('touchmove', tm);
      b.removeEventListener('touchend', te);
      b.removeEventListener('touchcancel', te);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [md]);

  const panel = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={modal}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      style={{ ['--sheet-h' as string]: `${phoneHeight}vh` }}
      className={`animate-sheet pointer-events-auto fixed inset-x-0 bottom-0 z-[65] flex max-h-[var(--sheet-h)] flex-col overflow-hidden rounded-t-2xl border-t border-rule bg-paper shadow-[0_-12px_40px_rgb(0_0_0/0.18)] md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-full md:rounded-none md:border-l md:border-t-0 md:shadow-2xl ${WIDTH[width]}`}
    >
      <button
        type="button"
        data-grip
        aria-label={`${backLabel} (or drag down)`}
        title="Drag down or tap to close"
        onClick={(e) => e.detail === 0 && onClose()}
        {...pointerDrag(onClose)}
        className="focus-ring group flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing md:hidden"
      >
        <span aria-hidden className="h-1.5 w-10 rounded-full bg-ink/25 transition-colors group-hover:bg-ink/40 group-active:bg-ink/50" />
      </button>
      <div {...pointerDrag()} className="shrink-0 touch-none md:touch-auto">
      <DetailHeader
        backRef={backRef}
        backLabel={backLabel}
        onBack={onClose}
        title={title}
        position={position}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel={prevLabel}
        nextLabel={nextLabel}
        className="shrink-0 border-b border-rule bg-paper px-3 py-2"
      />
      </div>
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
        {footer && (
          <DetailHeader
            backLabel={backLabel}
            onBack={onClose}
            onPrev={onPrev}
            onNext={onNext}
            prevLabel={prevLabel}
            nextLabel={nextLabel}
            className="border-t border-rule px-3 py-3"
          />
        )}
      </div>
    </div>
  );

  return createPortal(
    modal ? (
      <div className="fixed inset-0 z-[65]">
        <div ref={shadeRef} className="animate-fade absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
        {panel}
      </div>
    ) : (
      panel
    ),
    document.body,
  );
}
