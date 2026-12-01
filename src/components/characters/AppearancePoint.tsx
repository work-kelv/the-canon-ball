import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Character } from '../../characterTypes';
import { cssColor, formatYearRange, roleCss } from '../../lib/characters';
import { RefText } from '../ScriptureRef';

/** "c. 1519 BC" / "c. AD 26": Theographic's narrative years are approximate. */
export const appearanceYear = (y: number) => `c. ${formatYearRange(y, y)}`;

/** One point on a heavenly being's line, as a short preview (hover) — not interactive. */
export function AppearancePreview({ c, k }: { c: Character; k: number }) {
  const a = c.appearanceRefs?.[k];
  if (!a) return null;
  return (
    <>
      <div className="font-sans text-xs font-semibold tabular-nums" style={{ color: cssColor(roleCss(c.role)) }}>
        {c.name} · {appearanceYear(a.year)}
      </div>
      <div className="mt-0.5 font-serif text-[14px] leading-snug">{a.note}</div>
      <div className="mt-1 font-sans text-[12px] text-ink-soft">{a.refs}</div>
      <div className="mt-1 font-sans text-[12px] italic text-ink-soft">Click to read the passages</div>
    </>
  );
}

/**
 * A point that was clicked or tapped: what happens there and the passages behind it (each opens the
 * WEB/BSB pop-up), with ‹ › to step along the line and a link to the being's full profile.
 */
export function AppearancePanel({
  c,
  k,
  at,
  onStep,
  onClose,
  onProfile,
}: {
  c: Character;
  k: number;
  at: { x: number; y: number };
  onStep: (k: number) => void;
  onClose: () => void;
  onProfile: () => void;
}) {
  const list = c.appearanceRefs ?? [];
  const a = list[k];
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Place it beside the point, kept on screen.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const left = Math.min(Math.max(8, at.x - w / 2), vw - w - 8);
    const below = at.y + 14;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, at.y - h - 14) : below;
    setPos({ left, top });
  }, [at.x, at.y, k]);

  // Esc and a click elsewhere close it; a Bible-verse pop-up opened from it keeps it open.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('[data-popover-open]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && k > 0) {
        e.preventDefault();
        onStep(k - 1);
      } else if (e.key === 'ArrowRight' && k < list.length - 1) {
        e.preventDefault();
        onStep(k + 1);
      }
    };
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (box.current?.contains(t) || t.closest('[data-popover-open]') || t.closest('[data-appearance-row]')) return;
      onClose();
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', down, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', down, true);
    };
  }, [k, list.length, onClose, onStep]);

  if (!a) return null;
  const role = cssColor(roleCss(c.role));
  const nav = 'focus-ring flex h-8 w-8 items-center justify-center rounded-full border border-rule hover:border-ink/50 disabled:opacity-30';
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label={`${c.name}, ${appearanceYear(a.year)}`}
      className="fixed z-[60] w-[20rem] max-w-[calc(100vw-16px)] rounded-md border border-rule bg-paper shadow-2xl"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, boxShadow: `inset 3px 0 0 ${role}` }}
    >
      <div className="flex items-center gap-2 border-b border-rule px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="font-display text-[16px] font-semibold leading-tight" style={{ color: role }}>
            {c.name}
          </div>
          <div className="font-sans text-[12px] tabular-nums text-ink-soft">
            {appearanceYear(a.year)} · appearance {k + 1} of {list.length}
          </div>
        </div>
        <button onClick={() => onStep(k - 1)} disabled={k === 0} aria-label="Previous appearance" className={nav}>
          <ChevronLeft size={16} aria-hidden />
        </button>
        <button onClick={() => onStep(k + 1)} disabled={k === list.length - 1} aria-label="Next appearance" className={nav}>
          <ChevronRight size={16} aria-hidden />
        </button>
        <button onClick={onClose} aria-label="Close" className={nav}>
          <X size={15} aria-hidden />
        </button>
      </div>
      <div className="space-y-2 px-3 py-2.5">
        <p className="font-serif text-[15px] leading-snug">{a.note}</p>
        <p className="flex gap-1.5 font-sans text-[13.5px] leading-relaxed">
          <BookOpen size={14} className="mt-1 shrink-0 text-ink-soft" aria-hidden />
          <span>
            <RefText text={a.refs} />
          </span>
        </p>
        <p className="font-sans text-[12px] text-ink-soft">Tap a reference to read it (WEB or BSB).</p>
        <button onClick={onProfile} className="focus-ring font-sans text-[12.5px] font-medium underline decoration-rule underline-offset-2 hover:decoration-ink">
          {c.name}’s full profile →
        </button>
      </div>
    </div>,
    document.body,
  );
}
