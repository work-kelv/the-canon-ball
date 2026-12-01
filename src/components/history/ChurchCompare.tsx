import { Fragment, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, CircleCheck, CircleDot, CircleX, ExternalLink } from 'lucide-react';
import { cssColor } from '../../lib/characters';
import { type BoundaryGroup, type Status, boundaryGroups, boundaryTests, churchFamilies, testStatus, testText } from '../../lib/history';
import { CHURCHES, ROWS, type RowId } from '../../data/churchCompare';
import { Segmented } from '../characters/controls';
import { RefText } from '../ScriptureRef';

/**
 * Compare any two churches in the Core beliefs circle, question by question, or read one question
 * across every church. Answers two churches share are shown once ("Both: …").
 */

interface Entry {
  id: string;
  name: string;
  group: string;
  css: string;
  tests: BoundaryGroup['tests'];
}

const BEYOND = 'Beyond the historic creeds';

/** Every church and movement in the circle, in the circle's order (the two other religions excepted). */
export const COMPARE_ENTRIES: Entry[] = [
  ...churchFamilies.flatMap((f) => f.members.map((m) => ({ id: m.id, name: m.name, group: f.name, css: f.css, tests: m.tests ?? f.tests }))),
  ...boundaryGroups.filter((g) => g.ring === 'outside').map((g) => ({ id: g.id, name: g.name, group: BEYOND, css: g.css, tests: g.tests })),
].filter((e) => CHURCHES[e.id]);

const byId = (id: string) => COMPARE_ENTRIES.find((e) => e.id === id)!;
const GROUPS = [...new Set(COMPARE_ENTRIES.map((e) => e.group))];

type Mode = 'one' | 'pair' | 'question';

/** Ask the comparison to show this church (from a detail card elsewhere on the page). */
export const COMPARE_EVENT = 'canon:compare-church';
export const canCompare = (id: string) => !!CHURCHES[id];

const STATUS: Record<Status, { label: string; css: string; Icon: typeof CircleCheck }> = {
  affirms: { label: 'Affirms', css: '--rel-mentor', Icon: CircleCheck },
  partial: { label: 'Partly', css: '--role-king', Icon: CircleDot },
  differs: { label: 'Differs', css: '--rel-rival', Icon: CircleX },
};

type Question = RowId | 'core';
const QUESTIONS: { id: Question; label: string }[] = [...ROWS.flatMap((g) => g.rows), { id: 'core' as const, label: 'The five core beliefs' }];

function ChurchPicker({ label, value, onChange, other }: { label: string; value: string; onChange: (id: string) => void; other: string }) {
  const e = byId(value);
  return (
    <label className="block min-w-0 flex-1">
      <span className="eyebrow mb-1 block">{label}</span>
      <span className="relative block">
        <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full" style={{ background: cssColor(e.css) }} />
        <select
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          className="focus-ring w-full appearance-none truncate rounded-md border border-rule bg-paper py-2 pl-8 pr-8 font-sans text-[15px] font-semibold"
          style={{ color: cssColor(e.css) }}
        >
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {COMPARE_ENTRIES.filter((x) => x.group === g).map((x) => (
                <option key={x.id} value={x.id} disabled={x.id === other} style={{ color: 'initial' }}>
                  {x.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-sans text-[12px] text-ink-soft">
          ▼
        </span>
      </span>
      <span className="mt-0.5 block font-sans text-[12px] text-ink-soft">{e.group}</span>
    </label>
  );
}

/** The five core beliefs for one church, as a short list (or one line when all are affirmed). */
function CoreList({ e }: { e: Entry }) {
  const all = boundaryTests.every((t) => testStatus(e as unknown as BoundaryGroup, t.id) === 'affirms');
  if (all)
    return (
      <p className="flex items-start gap-1.5 font-serif text-[15px] leading-snug">
        <CircleCheck size={16} className="mt-0.5 shrink-0" style={{ color: cssColor(STATUS.affirms.css) }} aria-hidden />
        Affirms all five, as the historic creeds teach them.
      </p>
    );
  return (
    <ul className="space-y-1.5">
      {boundaryTests.map((t) => {
        const s = testStatus(e as unknown as BoundaryGroup, t.id);
        const { Icon, css, label } = STATUS[s];
        const text = testText(e as unknown as BoundaryGroup, t.id);
        return (
          <li key={t.id} className="grid grid-cols-[1.1rem_1fr] gap-x-1.5">
            <Icon size={16} className="mt-0.5" style={{ color: cssColor(css) }} aria-label={label} />
            <span className="font-sans text-[13px] leading-snug">
              <b>{t.label}</b> <span style={{ color: cssColor(css) }}>· {label}</span>
              {s !== 'affirms' && text && <span className="block font-serif text-[14px] text-ink/85">{text}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const coreKey = (e: Entry) => boundaryTests.map((t) => `${testStatus(e as unknown as BoundaryGroup, t.id)}:${testText(e as unknown as BoundaryGroup, t.id) ?? ''}`).join('|');

function Tag({ e }: { e: Entry }) {
  return (
    <span className="mb-0.5 block font-sans text-[12px] font-bold uppercase tracking-wide" style={{ color: cssColor(e.css) }}>
      {e.name}
    </span>
  );
}

function PairRow({ label, a, b, same, render }: { label: string; a: Entry; b: Entry; same: boolean; render: (e: Entry) => React.ReactNode }) {
  return (
    <div className="border-t border-rule first:border-t-0">
      <h5 className="px-3 pt-2.5 font-sans text-[13px] font-semibold text-ink-soft">{label}</h5>
      {same ? (
        <div className="px-3 pb-3 pt-1">
          <span className="mb-0.5 block font-sans text-[12px] font-bold uppercase tracking-wide text-ink-soft">Both</span>
          {render(a)}
        </div>
      ) : (
        <div className="grid gap-x-4 gap-y-2.5 px-3 pb-3 pt-1 sm:grid-cols-2">
          {[a, b].map((e) => (
            <div key={e.id} className="border-l-[3px] pl-2.5" style={{ borderColor: cssColor(e.css, 0.7) }}>
              <Tag e={e} />
              {render(e)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const Text = ({ t }: { t: string }) => (
  <p className="font-serif text-[15px] leading-snug">
    <RefText text={t} />
  </p>
);

function Pair({ a, b }: { a: Entry; b: Entry }) {
  const A = CHURCHES[a.id];
  const B = CHURCHES[b.id];
  const sameCount = ROWS.flatMap((g) => g.rows).filter((r) => A[r.id] === B[r.id]).length;
  return (
    <div className="space-y-3">
      <p className="font-sans text-[12.5px] text-ink-soft">
        {sameCount === 0
          ? 'Every answer below differs.'
          : `${sameCount} of ${ROWS.flatMap((g) => g.rows).length} answers are the same for both, and are shown once.`}
      </p>
      {ROWS.map((g, gi) => (
        <section key={g.group} className="overflow-hidden rounded-md border border-rule bg-paper/85">
          <h4 className="eyebrow border-b border-rule bg-ink/[0.03] px-3 py-1.5">{g.group}</h4>
          {gi === 1 && <PairRow label="The five core beliefs" a={a} b={b} same={coreKey(a) === coreKey(b)} render={(e) => <CoreList e={e} />} />}
          {g.rows.map((r) => (
            <PairRow key={r.id} label={r.label} a={a} b={b} same={A[r.id] === B[r.id]} render={(e) => <Text t={CHURCHES[e.id][r.id]} />} />
          ))}
        </section>
      ))}
      <Sources entries={[a, b]} />
    </div>
  );
}

/** One question across every church; neighbours in a family with the same answer are merged. */
function OneQuestion({ q, onPick }: { q: Question; onPick: (id: string) => void }) {
  const blocks = useMemo(
    () =>
      GROUPS.map((g) => {
        const list = COMPARE_ENTRIES.filter((e) => e.group === g);
        const merged: { entries: Entry[]; key: string }[] = [];
        for (const e of list) {
          const key = q === 'core' ? coreKey(e) : CHURCHES[e.id][q];
          const last = merged[merged.length - 1];
          if (last && last.key === key) last.entries.push(e);
          else merged.push({ entries: [e], key });
        }
        return { g, css: list[0].css, merged };
      }),
    [q],
  );
  return (
    <div className="space-y-3">
      {blocks.map(({ g, css, merged }) => (
        <section key={g} className="overflow-hidden rounded-md border border-rule bg-paper/85">
          <h4 className="eyebrow border-b border-rule px-3 py-1.5" style={{ background: cssColor(css, 0.08), color: cssColor(css) }}>
            {g}
          </h4>
          <ul className="divide-y divide-rule">
            {merged.map(({ entries }) => (
              <li key={entries[0].id} className="px-3 py-2.5">
                <span className="mb-0.5 flex flex-wrap gap-x-2 font-sans text-[12px] font-bold uppercase tracking-wide">
                  {entries.map((e, i) => (
                    <button key={e.id} onClick={() => onPick(e.id)} className="focus-ring min-h-6 rounded-sm uppercase hover:underline" style={{ color: cssColor(e.css) }} title={`Read about ${e.name}`}>
                      {e.name}
                      {i < entries.length - 1 ? ',' : ''}
                    </button>
                  ))}
                </span>
                {q === 'core' ? <CoreList e={entries[0]} /> : <Text t={CHURCHES[entries[0].id][q]} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Where a church's teaching is summarised from. */
function Sources({ entries }: { entries: Entry[] }) {
  return (
    <div className="font-sans text-[12px] leading-relaxed text-ink-soft">
      <span className="font-semibold text-ink">In their own words: </span>
      {entries.map((e, i) => (
        <Fragment key={e.id}>
          {i > 0 && ' · '}
          {CHURCHES[e.id].sources.map((s, j) => (
            <Fragment key={s.url}>
              {j > 0 && ', '}
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center gap-0.5 underline decoration-rule underline-offset-2 hover:decoration-ink">
                {s.label}
                <ExternalLink size={10} aria-hidden />
              </a>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** One church, read like a short article: each question a heading, its answer below. */
function Profile({ e, onCompare }: { e: Entry; onCompare: () => void }) {
  const c = CHURCHES[e.id];
  const col = cssColor(e.css);
  const answer = 'font-serif text-[17px] leading-relaxed';
  return (
    <article className="overflow-hidden rounded-md border border-rule bg-paper/85" style={{ boxShadow: `inset 4px 0 0 ${col}` }}>
      <header className="px-5 pb-3 pt-4" style={{ background: `linear-gradient(120deg, ${cssColor(e.css, 0.14)}, transparent 75%)` }}>
        <span className="eyebrow">{e.group === BEYOND ? BEYOND : `${e.group} family`}</span>
        <h4 className="font-display text-[28px] font-semibold leading-tight" style={{ color: col }}>
          {e.name}
        </h4>
      </header>
      {ROWS.map((g, gi) => (
        <section key={g.group} className="border-t border-rule px-5 py-4">
          <h5 className="eyebrow mb-3">{g.group}</h5>
          <dl className="space-y-4">
            {gi === 1 && (
              <div>
                <dt className="mb-1 font-sans text-[14px] font-semibold">The five core beliefs</dt>
                <dd>
                  <CoreList e={e} />
                </dd>
              </div>
            )}
            {g.rows.map((r) => (
              <div key={r.id}>
                <dt className="mb-1 font-sans text-[14px] font-semibold">{r.label}</dt>
                <dd className={answer}>
                  <RefText text={c[r.id]} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <footer className="space-y-3 border-t border-rule px-5 py-4">
        <button
          onClick={onCompare}
          className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 font-sans text-[14px] font-medium text-paper"
        >
          <ArrowLeftRight size={15} aria-hidden /> Compare {e.name} with another church
        </button>
        <Sources entries={[e]} />
      </footer>
    </article>
  );
}

export function ChurchCompare() {
  const [{ a, b }, setPair] = useState({ a: 'methodist', b: 'baptist' });
  const [mode, setMode] = useState<Mode>('one');
  const [one, setOne] = useState('methodist');
  const [q, setQ] = useState<Question>('baptism');

  // A detail card elsewhere asked to compare one church: put it on the left.
  useEffect(() => {
    const on = (ev: Event) => {
      const id = (ev as CustomEvent<string>).detail;
      if (!canCompare(id)) return;
      setMode('pair');
      setPair((p) => (id === p.a ? p : { a: id, b: p.b === id ? p.a : p.b }));
    };
    window.addEventListener(COMPARE_EVENT, on);
    return () => window.removeEventListener(COMPARE_EVENT, on);
  }, []);

  const pickA = (id: string) => setPair((p) => ({ a: id, b: id === p.b ? p.a : p.b }));
  const pickB = (id: string) => setPair((p) => ({ a: id === p.a ? p.b : p.a, b: id }));

  return (
    <div className="space-y-3">
      <Segmented<Mode>
        label="View"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'one', label: 'One church' },
          { id: 'pair', label: 'Compare two' },
          { id: 'question', label: 'One question' },
        ]}
      />
      {mode === 'one' ? (
        <>
          <div className="rounded-md border border-rule bg-paper/85 px-3 py-3">
            <ChurchPicker label="Church" value={one} onChange={setOne} other="" />
          </div>
          <Profile
            e={byId(one)}
            onCompare={() => {
              setPair((p) => (one === p.a ? p : { a: one, b: p.b === one ? p.a : p.b }));
              setMode('pair');
              document.getElementById('compare-churches')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </>
      ) : mode === 'pair' ? (
        <>
          <div className="flex items-end gap-2 rounded-md border border-rule bg-paper/85 px-3 py-3">
            <ChurchPicker label="Compare" value={a} onChange={pickA} other={b} />
            <button
              onClick={() => setPair((p) => ({ a: p.b, b: p.a }))}
              aria-label="Swap the two churches"
              title="Swap"
              className="focus-ring mb-6 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rule hover:border-ink/50"
            >
              <ArrowLeftRight size={16} aria-hidden />
            </button>
            <ChurchPicker label="with" value={b} onChange={pickB} other={a} />
          </div>
          <Pair a={byId(a)} b={byId(b)} />
        </>
      ) : (
        <>
          <label className="block rounded-md border border-rule bg-paper/85 px-3 py-3">
            <span className="eyebrow mb-1 block">Question</span>
            <select
              value={q}
              onChange={(ev) => setQ(ev.target.value as Question)}
              className="focus-ring w-full rounded-md border border-rule bg-paper px-3 py-2 font-sans text-[15px] font-semibold"
            >
              {QUESTIONS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block font-sans text-[12px] text-ink-soft">Churches that give the same answer are grouped. Tap a name to read about that church.</span>
          </label>
          <OneQuestion
            q={q}
            onPick={(id) => {
              setOne(id);
              setMode('one');
              document.getElementById('compare-churches')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </>
      )}
      <p className="font-sans text-[12px] leading-snug text-ink-soft">
        Short summaries of each church’s own teaching, from its confessions, catechisms or statements of belief; within a family, practice can vary from
        congregation to congregation. Membership figures are the churches’ own approximate counts. Judaism and Islam, also shown in the circle, are other
        religions and are not compared here.
      </p>
    </div>
  );
}
