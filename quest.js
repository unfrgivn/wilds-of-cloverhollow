export const song = ['rose', 'sun', 'sky'];

export const initial = () => ({ phase: 'talk', notes: 0 });

// `?battle` shortcut: the frog has explained, all three bells are rung.
export const ready = () => ({ phase: 'meet', notes: song.length });

// The raccoon encounter is a live action battle: 'meet' starts it, 'victory'
// moves on to the return trip, and 'withdraw' safely resets the attempt.
export function advance(state, event) {
  const { phase, notes } = state;
  if (phase === 'talk' && event === 'talk') return { ...state, phase: 'bells' };
  if (phase === 'bells' && song.includes(event)) {
    const next = event === song[notes] ? notes + 1 : 0;
    return { ...state, notes: next, phase: next === song.length ? 'meet' : 'bells' };
  }
  if (phase === 'meet' && event === 'meet') return { ...state, phase: 'calm' };
  if (phase === 'calm' && event === 'victory') return { ...state, phase: 'home' };
  if (phase === 'calm' && event === 'withdraw') return { ...state, phase: 'meet' };
  if (phase === 'home' && event === 'talk') return { ...state, phase: 'done' };
  return state;
}
