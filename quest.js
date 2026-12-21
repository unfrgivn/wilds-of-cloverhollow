export const song=['rose','sun','sky'];
export const initial=()=>({phase:'talk',notes:0,hits:0});

export function advance(state,event) {
  const {phase,notes,hits}=state;
  if(phase==='talk' && event==='talk') return {...state,phase:'bells'};
  if(phase==='bells' && song.includes(event)) {
    const next=event===song[notes]?notes+1:0;
    return {...state,notes:next,phase:next===song.length?'meet':'bells'};
  }
  if(phase==='meet' && event==='meet') return {...state,phase:'calm'};
  if(phase==='calm' && event==='hit') return {...state,hits:hits+1,phase:hits===2?'home':'calm'};
  if(phase==='home' && event==='talk') return {...state,phase:'done'};
  return state;
}
