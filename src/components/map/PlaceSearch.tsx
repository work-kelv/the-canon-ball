import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import type { PlaceInfo } from '../../lib/geography';
import { cssColor } from '../../lib/characters';
import { PLACE_COUNT, type PlaceHit, excerpt, searchPlaces } from '../../lib/placeSearch';

/** The matched part of a text, marked. */
function Marked({ text, span }: { text: string; span?: [number, number] }) {
  if (!span) return <>{text}</>;
  return (
    <>
      {text.slice(0, span[0])}
      <mark className="rounded-[2px] px-px text-inherit" style={{ background: cssColor('--role-king', 0.28) }}>
        {text.slice(span[0], span[1])}
      </mark>
      {text.slice(span[1])}
    </>
  );
}

function HitText({ hit }: { hit: PlaceHit }) {
  const p = hit.place;
  const modern = [p.modern, p.modernCountry].filter(Boolean).join(', ');
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-sans text-[14px] font-semibold leading-tight">
        <Marked text={p.name} span={hit.field === 'name' ? hit.span : undefined} />
      </span>
      <span className="block truncate font-sans text-[12px] leading-snug text-ink-soft">
        {hit.field === 'description' && hit.span ? (
          (() => {
            const x = excerpt(p.description!, hit.span);
            return (
              <>
                {x.before}
                <Marked text={x.match} span={[0, x.match.length]} />
                {x.after}
              </>
            );
          })()
        ) : hit.field === 'modern' ? (
          <>
            Today: <Marked text={p.modern!} span={hit.span} />
            {p.modernCountry ? `, ${p.modernCountry}` : ''}
          </>
        ) : hit.field === 'country' ? (
          <>
            {p.modern ? `${p.modern}, ` : ''}
            <Marked text={p.modernCountry!} span={hit.span} />
          </>
        ) : (
          modern || p.featureType || 'Place'
        )}
      </span>
    </span>
  );
}

/**
 * Search the map's places by ancient name, modern name, country or dictionary note, as you type.
 * A combobox: ↑ ↓ move through the results, Enter picks, Esc closes (or clears).
 */
export function PlaceSearch({ onPick, className = '' }: { onPick: (p: PlaceInfo) => void; className?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => searchPlaces(q), [q]);
  const id = useId();
  const listId = `${id}-list`;
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const showList = open && q.trim().length > 0;

  useEffect(() => setActive(0), [q]);
  // Close when tapping or clicking elsewhere.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', down);
    return () => window.removeEventListener('pointerdown', down);
  }, [open]);
  // Keep the highlighted result in view.
  useEffect(() => {
    if (showList) document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, showList, id]);

  const pick = (h: PlaceHit) => {
    onPick(h.place);
    setQ(h.place.name);
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-label="Search places"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && hits.length ? `${id}-opt-${active}` : undefined}
        value={q}
        placeholder={`Search ${PLACE_COUNT} places (Corinth, Iraq…)`}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => q && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && hits.length) {
            e.preventDefault();
            setOpen(true);
            setActive((a) => (a + 1) % hits.length);
          } else if (e.key === 'ArrowUp' && hits.length) {
            e.preventDefault();
            setActive((a) => (a - 1 + hits.length) % hits.length);
          } else if (e.key === 'Enter' && showList && hits[active]) {
            e.preventDefault();
            pick(hits[active]);
          } else if (e.key === 'Escape') {
            // Leave Esc for the full-screen map or a sheet once the search is empty.
            if (showList || q) e.stopPropagation();
            if (showList) setOpen(false);
            else setQ('');
          }
        }}
        className="focus-ring h-10 w-full rounded-full border border-rule bg-paper pl-9 pr-9 font-sans text-[14px] placeholder:text-ink-soft"
      />
      {q && (
        <button
          type="button"
          onClick={() => {
            setQ('');
            setOpen(false);
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="focus-ring absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:bg-ink/5 hover:text-ink"
        >
          <X size={15} aria-hidden />
        </button>
      )}

      <div
        id={listId}
        role="listbox"
        aria-label="Places found"
        hidden={!showList}
        className="absolute left-0 right-0 top-full z-40 mt-1 max-h-[min(60vh,24rem)] min-w-[16rem] overflow-y-auto overscroll-contain rounded-md border border-rule bg-paper py-1 shadow-xl"
      >
        {hits.map((h, i) => (
          <div
            key={h.place.id}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            // Keep focus in the input on mouse press; pick on click, so a finger scrolling the list doesn't pick.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(h)}
            onMouseMove={() => setActive(i)}
            className={`flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-1.5 ${i === active ? 'bg-ink/[0.07]' : ''}`}
          >
            <MapPin size={15} className="shrink-0 text-ink-soft" aria-hidden />
            <HitText hit={h} />
            {h.place.verseCount > 0 && (
              <span className="shrink-0 font-sans text-[12px] tabular-nums text-ink-soft" title="Verses naming this place">
                {h.place.verseCount} v.
              </span>
            )}
          </div>
        ))}
        {hits.length === 0 && <p className="px-3 py-2.5 font-sans text-[13px] text-ink-soft">No place matches “{q.trim()}”.</p>}
      </div>
      <span className="sr-only" aria-live="polite">
        {showList ? (hits.length ? `${hits.length} place${hits.length === 1 ? '' : 's'} found` : 'No places found') : ''}
      </span>
    </div>
  );
}
