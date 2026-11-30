// Draft / confirmed state of a month's generated schedule, and the yellow
// "changed since the latest update" bars derived from it.
//
// A month stores `scheduleConfirm`: null while the schedule is still a
// draft (generated, not yet confirmed — hidden from doctors), otherwise
//   { at, snapshot, prev }
// where `snapshot` is the schedule exactly as of the latest confirm and
// `prev` is the snapshot from the confirm before it (the same as `snapshot`
// for the very first confirm, so a first confirm has nothing to compare).
// Schedules are { 'YYYY-MM-DD': doctorId | null }.

const norm = (v) => v || null;

export function diffDates(a, b) {
  const out = new Set();
  new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(d => {
    if (norm((a || {})[d]) !== norm((b || {})[d])) out.add(d);
  });
  return out;
}

// Dates the live schedule has changed since the latest confirm — what the
// admin hasn't confirmed yet.
export function unconfirmedChanges(confirm, effective) {
  return confirm ? diffDates(effective, confirm.snapshot) : new Set();
}

// The yellow bars. Anything edited since the latest confirm is flagged
// against that confirm (so it vanishes by itself if the day is put back).
// Once nothing is pending, the bars keep showing what the latest confirm
// itself changed relative to the one before it, so people reading the
// confirmed schedule still see what's new. null = draft, no bars at all.
export function confirmBars(confirm, effective) {
  if (!confirm) return null;
  const pending = unconfirmedChanges(confirm, effective);
  return pending.size > 0 ? pending : diffDates(confirm.snapshot, confirm.prev);
}

export function nextConfirm(prevConfirm, effective, atIso) {
  const snapshot = { ...effective };
  return { at: atIso, snapshot, prev: prevConfirm ? prevConfirm.snapshot : { ...snapshot } };
}

// A marketplace swap changes who works a day, but it isn't an edit anyone
// has to flag or re-confirm, so fold it into the confirmed baseline instead
// of letting it show up as a change. effBefore/effAfter are the month's
// effective schedule either side of the swap. A day where the admin already
// has an unconfirmed edit is left alone, so it keeps showing as changed.
// Returns the same object when there's nothing to absorb.
export function absorbScheduleChange(confirm, effBefore, effAfter) {
  if (!confirm) return confirm;
  const changed = diffDates(effBefore, effAfter);
  if (changed.size === 0) return confirm;
  const snapshot = { ...confirm.snapshot };
  const prev = { ...confirm.prev };
  changed.forEach(date => {
    if (norm((effBefore || {})[date]) !== norm(snapshot[date])) return; // pending admin edit
    const hadBar = norm(snapshot[date]) !== norm(prev[date]);
    const newId = norm((effAfter || {})[date]);
    snapshot[date] = newId;
    if (!hadBar) prev[date] = newId;
  });
  return { ...confirm, snapshot, prev };
}
