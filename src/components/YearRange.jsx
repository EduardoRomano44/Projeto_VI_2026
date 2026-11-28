import { useEffect, useMemo, useRef, useState } from 'react';

const CELL = 56;

// Draggable year carousel. The highlighted window covers `span` consecutive years; `value` is the last one.
export default function YearRange({ years, value, onChange, label, span = 2 }) {
  const ascending = useMemo(() => [...years].sort((a, b) => a - b), [years]);
  const count = ascending.length;
  const committed = ascending.indexOf(value) - (span - 1);
  const [pending, setPending] = useState(null);
  const pendingRef = useRef(null);
  const timer = useRef(null);
  const index = pending ?? committed;
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);
  const lastWheel = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);
  const clamp = (i) => Math.min(count - span, Math.max(0, i));
  const commit = (i) => {
    clearTimeout(timer.current);
    pendingRef.current = null;
    setPending(null);
    onChange(ascending[clamp(i) + span - 1]);
  };
  const stage = (i, delay) => {
    const target = clamp(i);
    pendingRef.current = target;
    setPending(target);
    clearTimeout(timer.current);
    if (delay !== undefined) timer.current = setTimeout(() => commit(target), delay);
  };
  const select = (i) => stage(i, 220);
  const onKeyDown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') select(index - 1);
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') select(index + 1);
    else if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(count - span);
    else return;
    event.preventDefault();
  };
  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start: index, moved: false };
    setDragging(true);
  };
  const onPointerMove = (event) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    if (Math.abs(dx) > 4) state.moved = true;
    if (state.moved) stage(state.start - Math.round(dx / CELL));
  };
  const onPointerUp = (event) => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    if (state?.moved) { if (pendingRef.current !== null) commit(pendingRef.current); return; }
    if (!state) return;
    const box = event.currentTarget.getBoundingClientRect();
    // Cells clicked outside the window shift it so the clicked year becomes its nearest edge.
    const offset = (event.clientX - (box.left + box.width / 2)) / CELL;
    const outside = Math.abs(offset) - span / 2;
    commit(index + (outside > 0 ? Math.sign(offset) * Math.ceil(outside) : 0));
  };
  const onWheel = (event) => {
    const now = Date.now();
    if (now - lastWheel.current < 140) return;
    lastWheel.current = now;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta) select(index + Math.sign(delta));
  };

  const last = index + span - 1;
  return (
    <div
      className={`year-range ${dragging ? 'dragging' : ''}`}
      style={{ '--cell': `${CELL}px`, '--span': span }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={ascending[span - 1]}
      aria-valuemax={ascending[count - 1]}
      aria-valuenow={ascending[last]}
      aria-valuetext={span > 1 ? `${ascending[index]} → ${ascending[last]}` : String(ascending[last])}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; setDragging(false); if (pendingRef.current !== null) commit(pendingRef.current); }}
      onWheel={onWheel}
    >
      <span className="year-pill" aria-hidden="true">
        {span > 1 && <svg width="12" height="8" viewBox="0 0 12 8"><path d="M1 4h9M7.2 1.2 10 4 7.2 6.8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
      <div className="year-window">
        <div className="year-strip" style={{ transform: `translateX(calc(${-(index + span / 2)} * var(--cell)))` }}>
          {ascending.map((year, i) => {
            const distance = i < index ? index - i : i > last ? i - last : 0;
            return (
              <span key={year} className={`year-cell ${distance === 0 ? 'in' : ''}`} style={{ opacity: [1, 0.7, 0.4, 0.2][Math.min(distance, 3)] }}>{year}</span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
