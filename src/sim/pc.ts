/** A desktop computer that can be taken apart, put together and switched on. What it does depends only on what is in it. Nothing here knows the story. */
export type HddId = 'hddA' | 'hddB' | 'hddN' | 'hddM' | 'hddS';
export type PartId = 'cpu5' | 'cpu1700' | 'cooler' | 'ramA' | 'ramB' | 'ram4' | 'sod' | 'ssd' | 'gpu' | 'psu450' | 'psu750' | HddId;
export type SlotId = 'cpu' | 'cooler' | 'a1' | 'a2' | 'b1' | 'b2' | 'm2' | 'pcie' | 'psu' | 'bay1' | 'bay2';
export type CableId = 'atx24' | 'eps8' | 'pcie8' | 'fan' | 'sata1' | 'sata2';
/** What a disc holds of Thorne's counting: everything, only what was there when it was unplugged, or nothing. */
export type Data = 'all' | 'march' | 'none';
export interface Pc {
  panel: boolean; mains: boolean; /** The switch on the power supply. */ psu: boolean; strap: boolean; paste: boolean; on: boolean;
  in: Partial<Record<SlotId, PartId>>;
  /** In its place, but not pushed home. */
  loose: SlotId[]; cables: CableId[]; /** Where the screen is plugged in. */ video: 'card' | 'board' | 'none';
  dead: PartId[]; deadSlot: SlotId[]; /** The socket in the wall makes bad contact. */ wall: boolean;
  data: Partial<Record<HddId, Data>>; /** Minutes that the failing disc can still run. */ life: number | null; /** What the rescue stick holds. */ copy: Data;
  /** Things lying on the mat that belong to this bench. */
  mat: PartId[]; /** A paper strip across the two big discs. */ sealed: boolean; /** The first lesson does not let you work without the strap. */ strict: boolean;
  /** Parts that were touched without the strap. */ bare: PartId[]; /** Somebody has written over the second disc. */ spoiled: boolean;
}
export type Kind = 'cpu' | 'cooler' | 'ram' | 'ssd' | 'gpu' | 'psu' | 'hdd';
export const PARTS: Record<PartId, { name: string; kind: Kind; look: string; does: string }> = {
  cpu5: { name: 'Processor, AM5', kind: 'cpu', look: 'A metal lid the size of a large stamp. Underneath there are flat gold points. “Socket AM5.”', does: 'It does the thinking. Every other part works for it.' },
  cpu1700: { name: 'Processor, LGA 1700', kind: 'cpu', look: 'From another maker, and a little longer than it is wide. “Socket LGA 1700.”', does: 'It does the thinking, but only on a board that was made for it.' },
  cooler: { name: 'Cooler with its fan', kind: 'cooler', look: 'Thin metal plates, with a fan that blows through them. The flat copper foot sits on the processor.', does: 'It carries the heat of the processor away.' },
  ramA: { name: 'Memory, DDR5 DIMM, stick 1', kind: 'ram', look: '“DDR5 DIMM, 16 GB.” A long stick with one notch in its gold edge.', does: 'It holds what the computer is working on now. It forgets everything when the power goes.' },
  ramB: { name: 'Memory, DDR5 DIMM, stick 2', kind: 'ram', look: '“DDR5 DIMM, 16 GB.” The twin of stick 1.', does: 'It holds what the computer is working on now. It forgets everything when the power goes.' },
  ram4: { name: 'Memory, DDR4 DIMM', kind: 'ram', look: '“DDR4 DIMM, 16 GB.” As long as the others, but its notch is in a slightly different place.', does: 'Memory of an older generation.' },
  sod: { name: 'Memory, DDR5 SODIMM', kind: 'ram', look: '“DDR5 SODIMM, 16 GB.” The right generation, but only half as long.', does: 'Memory for laptops, where there is little room.' },
  ssd: { name: 'Small drive, M.2 NVMe', kind: 'ssd', look: 'As small as a stick of chewing gum. Windows is on it.', does: 'It keeps Windows and the programs, also without power. Nothing in it moves.' },
  gpu: { name: 'Graphics card', kind: 'gpu', look: 'Two fans, and a power socket of its own. “Up to 320 watts.”', does: 'It draws the picture for the screen.' },
  psu450: { name: 'Power supply, 450 watts', kind: 'psu', look: '“450 W. Input 100 to 240 V.” It finds out by itself how strong the mains is.', does: 'It turns the mains into the 12, 5 and 3.3 volts that the parts need.' },
  psu750: { name: 'Power supply, 750 watts', kind: 'psu', look: '“750 W. Input 100 to 240 V.” The same size as the other one.', does: 'It turns the mains into the 12, 5 and 3.3 volts that the parts need.' },
  hddA: { name: 'Big disc 1, 2 TB', kind: 'hdd', look: 'Heavy, 3.5 inches wide. In Thorne’s writing: “ONE”.', does: 'It keeps files on spinning metal plates. It keeps them without power too.' },
  hddB: { name: 'Big disc 2, 2 TB', kind: 'hdd', look: 'The twin of the first. In Thorne’s writing: “TWO”.', does: 'It keeps files on spinning metal plates. It keeps them without power too.' },
  hddN: { name: 'New disc, 4 TB, first', kind: 'hdd', look: 'New, and still in its silver bag. “4 TB, 3.5 inch, SATA.”', does: 'An empty disc with plenty of room.' },
  hddM: { name: 'New disc, 4 TB, second', kind: 'hdd', look: 'New, and still in its silver bag. “4 TB, 3.5 inch, SATA.”', does: 'An empty disc with plenty of room.' },
  hddS: { name: 'Spare disc, 1 TB', kind: 'hdd', look: 'From a drawer, and in good health. “1 TB, 3.5 inch, SATA.”', does: 'An empty disc, half as big as the old ones.' },
};
export const SLOTS: Record<SlotId, { name: string; kind: Kind }> = {
  cpu: { name: 'Processor socket', kind: 'cpu' }, cooler: { name: 'Cooler mount, around the processor', kind: 'cooler' },
  a1: { name: 'Memory slot A1', kind: 'ram' }, a2: { name: 'Memory slot A2', kind: 'ram' }, b1: { name: 'Memory slot B1', kind: 'ram' }, b2: { name: 'Memory slot B2', kind: 'ram' },
  m2: { name: 'M.2 slot', kind: 'ssd' }, pcie: { name: 'Long PCIe slot', kind: 'gpu' }, psu: { name: 'Place for the power supply', kind: 'psu' },
  bay1: { name: 'Disc bay 1', kind: 'hdd' }, bay2: { name: 'Disc bay 2', kind: 'hdd' },
};
export const CABLES: Record<CableId, { name: string }> = {
  atx24: { name: 'Wide 24-pin power plug, to the board' }, eps8: { name: '8-pin power plug, to the board beside the processor' }, pcie8: { name: '8-pin power plug, to the graphics card' },
  fan: { name: 'Small fan plug, to CPU_FAN on the board' }, sata1: { name: 'Data and power for bay 1' }, sata2: { name: 'Data and power for bay 2' },
};
const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
export const isPart = (x: string): x is PartId => x in PARTS;
export const isSlot = (x: string): x is SlotId => x in SLOTS;
export const isCable = (x: string): x is CableId => x in CABLES;
export const isHdd = (x: PartId): x is HddId => PARTS[x].kind === 'hdd';
export const slotOf = (p: Pc, id: PartId) => keys(p.in as Record<SlotId, PartId>).find((s) => p.in[s] === id);
/** What is not in the computer. */
export const spare = (p: Pc) => p.mat.filter((id) => !slotOf(p, id));

export type Do =
  | { do: 'panel' | 'mains' | 'psu' | 'strap' | 'paste' | 'power' | 'socket' | 'chart' | 'mirror' | 'copy' }
  | { do: 'video'; to: 'card' | 'board' } | { do: 'put'; part: PartId; slot: SlotId } | { do: 'take' | 'push' | 'look'; slot: SlotId } | { do: 'cable'; cable: CableId } | { do: 'health'; disc: HddId };
/** `no` says why nothing happened, `say` tells what did, and `bare` that a part was touched without the strap. */
export interface Answer { pc: Pc; no?: string; say?: string; bare?: boolean }
/** Roughly how long each thing takes a careful person, in minutes. */
export const COST: Record<Do['do'], number> = { panel: 1, mains: 0, psu: 0, strap: 0, paste: 1, power: 2, socket: 1, chart: 10, mirror: 120, copy: 15, video: 1, put: 3, take: 2, push: 1, look: 1, cable: 1, health: 3 };

const drop = <T,>(list: T[], x: T) => list.filter((y) => y !== x);
const DELICATE: Kind[] = ['cpu', 'ram', 'ssd', 'gpu', 'hdd'];
const WHERE: Record<Kind, string> = { cpu: 'A processor goes into the square socket with the lever.', cooler: 'The cooler goes on top of the processor.', ram: 'Memory goes into one of the four long, thin slots beside the processor.', ssd: 'This drive goes into the short, flat M.2 slot, lying down.', gpu: 'A graphics card goes into the long PCIe slot.', psu: 'The power supply has its own place at the bottom of the case.', hdd: 'A big disc goes into one of the two bays at the bottom.' };
const STICKS = ['a1', 'a2', 'b1', 'b2'] as const;

export function act(p: Pc, a: Do): Answer {
  const no = (t: string): Answer => ({ pc: p, no: t }), yes = (x: Partial<Pc>, say: string): Answer => ({ pc: { ...p, ...x }, say });
  switch (a.do) {
    case 'panel': return yes({ panel: !p.panel }, p.panel ? 'Two screws at the back, and the side comes off.' : 'The side is on again.');
    case 'strap': return yes({ strap: !p.strap }, p.strap ? 'The strap is off.' : 'The strap joins you to the bare metal of the case. Now you and the computer carry the same charge, and no spark can jump.');
    case 'mains': return p.in.psu ? yes({ mains: !p.mains, on: false }, p.mains ? 'It was plugged in. Now the plug is out.' : 'It was not plugged in. Now the plug is in the wall.') : no('There is no power supply in the case to plug in.');
    case 'psu': return p.in.psu ? yes({ psu: !p.psu, on: false }, p.psu ? 'The switch at the back was on. Now it is off.' : 'The switch at the back was off. Now it is on.') : no('There is no power supply in the case.');
    case 'socket': return yes({ wall: false, on: false }, 'You run the cable to a socket on the other side of the room.');
    case 'video':
      if (a.to === 'card' && !slotOf(p, 'gpu')) return no('There is no graphics card to plug the screen into.');
      return p.video === a.to ? { pc: p, say: `The screen is plugged into the ${a.to === 'card' ? 'graphics card' : 'board'} already.` } : yes({ video: a.to }, `The screen ${p.video === 'none' ? 'was not plugged in' : `was plugged into the ${p.video === 'card' ? 'graphics card' : 'board'}`}. Now it is plugged into the ${a.to === 'card' ? 'graphics card' : 'board'}.`);
    case 'power': return p.on ? yes({ on: false }, 'It is off.') : start(p);
    case 'health': return health(p, a.disc);
    case 'chart': case 'copy': case 'mirror': return running(p, a.do);
  }
  // Everything from here on needs a hand inside the case.
  if (p.panel) return no('The side panel is in the way. Take it off first.');
  if (a.do === 'look') return { pc: p, say: look(p, a.slot) };
  if (p.mains) return no('Stop. The plug is still in the wall. Pull it out before you put a hand in there.');
  const spot = a.do === 'put' || a.do === 'take' || a.do === 'push' ? a.slot : a.do === 'cable' && a.cable.startsWith('sata') ? 'bay1' : null;
  if (p.sealed && spot?.startsWith('bay')) return no('A strip of paper is glued across both discs. On it, in Thorne’s writing: “They are counting. Leave them.” So leave them, for now.');
  if (a.do === 'cable') {
    if (!p.in.psu && a.cable !== 'fan') return no('This cable comes from the power supply, and there is none in the case.');
    if (a.cable === 'pcie8' && p.in.pcie !== 'gpu') return no('There is no graphics card yet to plug it into.');
    if (a.cable === 'fan' && !p.in.cooler) return no('The fan sits on the cooler, and the cooler is not in yet.');
    if (a.cable.startsWith('sata') && !p.in[a.cable === 'sata1' ? 'bay1' : 'bay2']) return no('There is no disc in that bay to plug it into.');
    const has = p.cables.includes(a.cable);
    return yes({ cables: has ? drop(p.cables, a.cable) : [...p.cables, a.cable] }, has ? 'It was plugged in. You press the little clip and pull, and now it is out.' : 'It was hanging loose. Now it is in, and the little clip snaps shut.');
  }
  const touched = a.do === 'paste' ? 'cpu5' : a.do === 'put' ? a.part : p.in[(a as { slot: SlotId }).slot], bare = !p.strap && !!touched && DELICATE.includes(PARTS[touched].kind);
  if (bare && p.strict) return no('Wait. Put on the wrist strap first. A spark that you would not even feel can kill a part.');
  const r = inside(p, a, no, yes);
  if (!bare || r.no) return r;
  return { ...r, bare: true, pc: { ...r.pc, bare: r.pc.bare.includes(touched!) ? r.pc.bare : [...r.pc.bare, touched!] } };
}
function inside(p: Pc, a: Extract<Do, { do: 'paste' | 'put' | 'take' | 'push' | 'look' | 'cable' }> | { do: string }, no: (t: string) => Answer, yes: (x: Partial<Pc>, say: string) => Answer): Answer {
  if (a.do === 'paste') {
    if (!p.in.cpu) return no('Paste goes on top of the processor, and there is none in the socket.');
    if (p.in.cooler) return no('The cooler is in the way. The paste belongs between it and the processor.');
    return p.paste ? yes({ paste: false }, 'You wipe the paste off with a cloth. The lid shines.') : yes({ paste: true }, 'A drop as big as a pea. The cooler will press it flat, and it fills the gaps that you cannot see.');
  }
  if (a.do === 'push') { const s = (a as { slot: SlotId }).slot; if (!p.in[s]) return no('There is nothing in there to press.'); return p.loose.includes(s) ? yes({ loose: drop(p.loose, s) }, 'It moves a little, and then it clicks. It was not all the way in.') : { pc: p, say: 'You press. Nothing moves. It was sitting tight already.' }; }
  if (a.do === 'take') {
    const s = (a as { slot: SlotId }).slot, id = p.in[s];
    if (!id) return no('There is nothing in there.');
    if (s === 'cpu' && p.in.cooler) return no('The cooler sits on top of it. Take that off first.');
    if (s === 'cooler' && p.cables.includes('fan')) return no('Its fan is still plugged into the board. Pull that little plug out first.');
    if (s === 'pcie' && p.cables.includes('pcie8')) return no('Its power cable is still plugged in. Pull that out first.');
    const wire = s === 'bay1' ? 'sata1' : s === 'bay2' ? 'sata2' : null;
    if (wire && p.cables.includes(wire)) return no('Its cables are still plugged in. Pull them out first.');
    const { [s]: _, ...rest } = p.in, base = { in: rest, loose: drop(p.loose, s) };
    if (s === 'psu') return yes({ ...base, cables: p.cables.filter((c) => c === 'fan'), mains: false, on: false }, 'You unplug all its cables from the parts, undo four screws at the back, and lift it out. It is heavy. Never open the metal box itself: it can hold a dangerous charge long after the plug is out.');
    if (s === 'pcie') return yes({ ...base, video: p.video === 'card' ? 'none' : p.video }, 'Graphics card: out, and on the mat. The screen has no plug now.');
    if (s === 'cooler') return yes({ ...base, paste: false }, p.paste ? 'It comes off with a little twist. The old paste is spread out thin and grey underneath. You wipe it away, because it is used only once.' : 'It comes off easily. The top of the processor is bare metal, clean and dry. There was no paste.');
    return yes(base, `${PARTS[id].name}: out, and on the mat.`);
  }
  const { part: id, slot: s } = a as { part: PartId; slot: SlotId }, part = PARTS[id];
  if (part.kind !== SLOTS[s].kind) return no(`That does not belong there. ${WHERE[part.kind]}`);
  if (p.in[s]) return no('There is something in there already.');
  if (slotOf(p, id)) return no('It is in the computer already. Take it out first.');
  if (id === 'cpu1700') return no('It does not fit. This board has an AM5 socket, and this processor was made for LGA 1700. Never push: the thin contacts bend.');
  if (id === 'ram4') return no('The notch does not meet the ridge in the slot. This board takes DDR5, and this is DDR4. Do not force it.');
  if (id === 'sod') return no('It is far too short for the slot. This is a SODIMM, for laptops. The board takes the long kind, DIMM.');
  if (s === 'cooler' && !p.in.cpu) return no('There is no processor yet for it to cool.');
  return yes({ in: { ...p.in, [s]: id } }, { cpu: 'You lift the lever, and it drops in by its own weight. The little triangles at the corner match. The lever holds it.', cooler: p.paste ? 'Four screws, crosswise, a little at a time. The paste spreads out underneath.' : 'Four screws, crosswise. Metal on metal.', ram: 'You press evenly, and both ends click.', ssd: 'It slides in at a slant. You lay it flat and fasten one tiny screw.', gpu: 'The long edge goes in, and the clip at the end snaps.', psu: 'Four screws at the back. Its cables are not plugged into anything yet.', hdd: 'It slides into the bay. Two screws hold it. Its cables are not plugged in yet.' }[part.kind]);
}
function look(p: Pc, s: SlotId): string {
  const id = p.in[s];
  if (!id) return s === 'cooler' && p.in.cpu ? `You see the top of the processor. ${p.paste ? 'There is fresh paste on it.' : 'It is bare metal.'}` : `${SLOTS[s].name}: empty.`;
  if (p.loose.includes(s)) return `${PARTS[id].name}: one end stands a little higher than the other.`;
  if (s === 'cooler') return `The cooler sits firmly. Its fan is ${p.cables.includes('fan') ? 'plugged into the board' : 'not plugged in: the little plug hangs in the air'}. What is underneath can only be seen when it is off.`;
  if (s === 'psu') return `${PARTS[id].look} It smells of nothing, and nothing on it is burnt.`;
  return `${PARTS[id].name}: it sits straight and level.`;
}

/** The two big discs together. Thorne had them set up as mirrors of each other (RAID 1), and a missing half is copied by itself. */
export interface Arr { state: 'none' | 'missing' | 'one' | 'two' | 'copying' | 'small'; line: string; from?: HddId; to?: HddId; holds: Data }
export function arr(p: Pc): Arr {
  const bays = (['bay1', 'bay2'] as const).filter((b) => p.in[b]);
  if (!bays.length) return { state: 'none', line: '', holds: 'none' };
  const live = bays.filter((b) => p.cables.includes(b === 'bay1' ? 'sata1' : 'sata2') && !p.loose.includes(b)).map((b) => p.in[b] as HddId).filter((d) => !p.dead.includes(d));
  const has = (d: HddId) => p.data[d] ?? 'none', best = live.find((d) => has(d) === 'all') ?? live.find((d) => has(d) === 'march');
  if (!best) return { state: 'missing', line: 'ARRAY MISSING. No disc with data found', holds: 'none' };
  const other = live.find((d) => d !== best), holds = has(best);
  if (!other) return { state: 'one', line: 'RAID 1, DEGRADED: 1 of 2 discs', from: best, holds };
  if (has(other) === holds) return { state: 'two', line: 'RAID 1, healthy: 2 of 2 discs', from: best, to: other, holds };
  if (other === 'hddS') return { state: 'small', line: 'RAID 1, DEGRADED: second disc is too small', from: best, to: other, holds };
  return { state: 'copying', line: `RAID 1, REBUILDING: copying to disc ${p.in.bay1 === other ? 1 : 2}`, from: best, to: other, holds };
}
/** The failing disc has only so many minutes left. */
function wear(p: Pc, minutes: number): Pc {
  const b = slotOf(p, 'hddA'); if (p.life === null || !b || p.dead.includes('hddA') || !p.cables.includes(b === 'bay1' ? 'sata1' : 'sata2')) return p;
  const life = p.life - minutes; return life > 0 ? { ...p, life } : { ...p, life: 0, dead: [...p.dead, 'hddA'], data: { ...p.data, hddA: 'none' } };
}
const click = (p: Pc) => (p.life === null || !slotOf(p, 'hddA') ? '' : p.dead.includes('hddA') ? ' Disc 1 has fallen silent.' : p.life > 110 ? ' Disc 1 clicks now and then.' : p.life > 50 ? ' Disc 1 clicks every few seconds.' : ' Disc 1 clicks without a pause.');
function start(p: Pc): Answer {
  const r = runs(p); if (!r.lit) return { pc: { ...p, on: false }, say: r.tell };
  let q: Pc = { ...p, on: true }, more = '';
  if (r.good) {
    const a = arr(q);
    if (a.state === 'copying' && a.to === 'hddB' && !q.spoiled) { q = { ...q, spoiled: true }; more = ' Then you see it: the machine has begun to copy disc 1 over disc 2. Whatever stood on disc 2 since the day it was unplugged is being written over.'; }
    q = wear(q, 5); more += click(q);
  }
  return { pc: q, say: r.tell + more };
}
function running(p: Pc, what: 'chart' | 'copy' | 'mirror'): Answer {
  const no = (t: string): Answer => ({ pc: p, no: t });
  if (!p.on) return no('It is not running. Switch it on first.');
  const r = runs(p); if (!r.good) return no('It has to start properly first.');
  if (what === 'chart') { const l = load(p); return { pc: { ...wear(p, 10), on: l.ok }, say: l.tell }; }
  const a = arr(p);
  if (a.state === 'none' || a.state === 'missing') return no('There is no disc with anything on it to copy from.');
  if (what === 'copy') { const q = wear(p, 15), cut = a.from === 'hddA' && q.dead.includes('hddA'); return cut ? { pc: q, say: 'The copy stops in the middle. Disc 1 has fallen silent, and nothing more comes from it.' } : { pc: { ...q, copy: a.holds }, say: `Every measurement is on the rescue stick now${a.holds === 'march' ? ', up to 12 March. After that this disc knows nothing' : ''}. That is a real backup: a second copy, in another place.${click(q)}` }; }
  if (a.state !== 'copying') return no(a.state === 'two' ? 'Both discs hold the same already.' : a.state === 'small' ? 'The computer refuses. A mirror must be at least as big as the disc it copies, and this one is only half as big.' : 'There is no second disc to copy to.');
  const q = wear(p, 120);
  if (a.from === 'hddA' && q.dead.includes('hddA')) return { pc: q, say: 'At some point in the second hour the clicking stops. Disc 1 is dead, and the copy on the new disc is not finished. It is worth nothing.' };
  return { pc: { ...q, data: { ...q.data, [a.to!]: a.holds } }, say: `Two hours later the copy is done. Both discs hold the same.${click(q)}` };
}
function health(p: Pc, d: HddId): Answer {
  const s = slotOf(p, d), wire = s && p.cables.includes(s === 'bay1' ? 'sata1' : 'sata2');
  if (p.dead.includes(d)) return { pc: p, say: `${PARTS[d].name}: no answer. It is dead.` };
  if (wire && !p.on) return { pc: p, no: 'It has to be running before the disc can answer. Or unplug the disc, and read it with the small adapter.' };
  const q = wire ? wear(p, 2) : p, how = wire ? '' : 'You read it through a small adapter that cannot write. ';
  const T: Record<HddId, string> = {
    hddA: `Running time: 26,304 hours. Bad places that were moved elsewhere: ${p.life === null ? 184 : '1,920'}. Waiting to be moved: ${p.life === null ? 12 : 340}. ${p.life === null ? 'Verdict: still passes, but wearing out.' : 'Verdict: FAILURE PREDICTED.'}`,
    hddB: 'Running time: 20,400 hours. Bad places: none. Verdict: good.', hddN: 'Running time: 0 hours. Bad places: none. Verdict: good.', hddM: 'Running time: 0 hours. Bad places: none. Verdict: good.', hddS: 'Running time: 900 hours. Bad places: none. Verdict: good.',
  };
  return { pc: q, say: `${how}${PARTS[d].name}. ${T[d]}${wire && d === 'hddA' ? click(q) : ''}` };
}

/** The four small lamps on the board. The one that stays lit names the part that the start got stuck at. */
export type Lamp = 'CPU' | 'DRAM' | 'VGA' | 'BOOT';
export interface Run { /** It keeps running. */ lit: boolean; fans: boolean; lamp?: Lamp; screen: string[]; picture: boolean; good: boolean; tell: string }
/** What happens when the button is pressed. */
export function runs(p: Pc): Run {
  const has = (s: SlotId) => !!p.in[s] && !p.loose.includes(s) && !p.dead.includes(p.in[s]!), wire = (c: CableId) => p.cables.includes(c);
  const r = (x: Partial<Run> & { tell: string }): Run => ({ lit: true, fans: true, screen: [], picture: false, good: false, ...x });
  const dead = (tell: string) => r({ lit: false, fans: false, tell }), black = (lamp: Lamp, more = '') => r({ lamp, tell: `The fans turn. The screen stays black${more}. On the board the small lamp marked ${lamp} stays lit.` });
  if (!has('psu') || !p.mains || !p.psu || !wire('atx24')) return dead('Nothing at all. No light, no sound, no fan.');
  if (!wire('eps8') || !has('cpu')) return black('CPU');
  if (!has('cooler')) return dead('It comes on, and after a few seconds it turns itself off. The processor was getting far too hot.');
  const sticks = STICKS.filter((s) => p.in[s]);
  if (!sticks.length || sticks.some((s) => !has(s) || p.deadSlot.includes(s))) return black('DRAM', ', and there are two short beeps, again and again');
  if (has('pcie') && !wire('pcie8')) return r(p.video === 'card' ? { lamp: 'VGA', picture: true, screen: ['PLEASE POWER DOWN AND CONNECT THE PCIe', 'POWER CABLE(S) FOR THIS GRAPHICS CARD'], tell: 'There is a picture, and it is a complaint: the graphics card has no power cable.' } : { lamp: 'VGA', tell: black('VGA').tell });
  if (p.in.pcie && !has('pcie')) return r({ lamp: 'VGA', tell: 'The fans turn, except the two on the graphics card. The screen stays black. On the board the small lamp marked VGA stays lit.' });
  // With a card fitted, this board sends the picture through the card and not through its own socket.
  const picture = p.video === (has('pcie') ? 'card' : 'board'), hot = !p.paste || !wire('fan'), a = arr(p);
  const post = ['BoardWright B650M      UEFI 2.10', `Processor     AM5, 8 cores    ${!p.paste ? '95' : !wire('fan') ? '91' : '45'} C`, `Fan           ${wire('fan') ? '1,200 turns a minute' : 'NOT TURNING'}`, `Memory        ${sticks.length * 16} GB DDR5${p.in.a2 && p.in.b2 || p.in.a1 && p.in.b1 ? ', dual channel' : ', single channel'}`, `Graphics      ${has('pcie') ? 'card in the PCIe slot, 8 GB' : 'inside the processor'}`, `Drive         ${has('m2') ? 'NVMe, 1 TB' : 'none found'}`, ...(a.state === 'none' ? [] : [`Discs         ${a.line}`])];
  if (!has('m2')) return r({ lamp: 'BOOT', picture, screen: picture ? [...post, '', 'No bootable device found.', 'Insert a boot device and press a key.'] : [], tell: picture ? 'It starts, and then it does not know what to start. On the board the small lamp marked BOOT stays lit.' : black('BOOT').tell });
  if (!picture) return r({ tell: 'One short beep, and the fans turn. No lamp stays lit, and the small drive is busy. But the screen says “No signal”.' });
  return r({ good: true, picture, screen: [...post, '', 'Starting Windows ...'], tell: `One short beep. Windows starts.${hot ? ' The air that comes out of the back is very warm.' : ''}` });
}
/** What the parts take when they work hard, and what the supply can give. */
export const watts = (p: Pc) => ({ need: 60 + 120 + (p.in.pcie && p.cables.includes('pcie8') ? 320 : 0), give: p.in.psu === 'psu750' ? 750 : p.in.psu === 'psu450' ? 450 : 0 });
/** What happens when it has to work hard. */
export function load(p: Pc): { ok: boolean; tell: string } {
  const w = watts(p);
  if (p.wall) return { ok: false, tell: 'The chart begins to draw itself. After a while the computer goes off, all at once. The desk lamp on the same socket went out with it for a moment. The processor was at 61 degrees.' };
  if (w.need > w.give) return { ok: false, tell: 'The chart begins to draw itself, and the fans of the graphics card speed up. In the same instant the computer goes off, as if somebody had pulled the plug. The desk lamp on the same socket did not flicker. The processor was at 58 degrees.' };
  if (!p.paste || !p.cables.includes('fan')) return { ok: false, tell: `The chart begins to draw itself. The processor goes from 95 to 100 degrees, and everything becomes slow. After four minutes the computer turns itself off. The desk lamp did not flicker.${p.cables.includes('fan') ? ' The fan on the cooler was roaring.' : ' The fan on the cooler never moved.'}` };
  return { ok: true, tell: `The chart draws itself to the end${p.in.pcie ? '' : ', slowly, because the processor has to do the drawing too'}. The processor stays at 68 degrees.` };
}

const base: Pc = { panel: true, mains: false, psu: true, strap: false, paste: false, in: { psu: 'psu450' }, loose: [], cables: [], video: 'none', on: false, dead: [], deadSlot: [], wall: false, data: {}, life: null, copy: 'none', mat: [], sealed: false, strict: false, bare: [], spoiled: false };
const parts: PartId[] = ['cpu5', 'cooler', 'ramA', 'ramB', 'ssd', 'gpu', 'psu450'];
/** In pieces on the mat, with some parts that do not belong. */
export const pieces: Pc = { ...base, mains: true, strict: true, sealed: true, mat: [...parts, 'cpu1700', 'ram4', 'sod', 'hddA', 'hddB'], in: { psu: 'psu450', bay1: 'hddA', bay2: 'hddB' }, cables: ['sata1'], data: { hddA: 'all', hddB: 'march' } };
/** Finished and healthy, except that one of the two discs has long been unplugged. */
export const whole: Pc = { ...pieces, strict: false, paste: true, in: { ...pieces.in, cpu: 'cpu5', cooler: 'cooler', a2: 'ramA', b2: 'ramB', m2: 'ssd', pcie: 'gpu' }, cables: ['atx24', 'eps8', 'pcie8', 'fan', 'sata1'], video: 'card', mat: [...parts, 'hddA', 'hddB'] };
/** Another computer of the same make, without big discs. */
export const other: Pc = { ...whole, sealed: false, in: { cpu: 'cpu5', cooler: 'cooler', a2: 'ramA', b2: 'ramB', m2: 'ssd', pcie: 'gpu', psu: 'psu750' }, cables: ['atx24', 'eps8', 'pcie8', 'fan'], data: {}, mat: ['cpu5', 'cooler', 'ramA', 'ramB', 'ssd', 'gpu', 'psu750', 'psu450'] };

/** What a finished computer needs, beyond starting. Empty when nothing is missing. */
export function wants(p: Pc): string {
  if (!p.in.pcie) return 'It starts. But the graphics card is still on the mat, and the chart needs it.';
  if (!p.paste) return 'It starts. But look at the temperature: 95 degrees, and it has nothing to do yet. There is no paste under the cooler.';
  if (!p.cables.includes('fan')) return 'It starts. But read the line about the fan: it is not turning. Its little plug is not on the board.';
  if (!(p.in.a2 && p.in.b2) && !(p.in.a1 && p.in.b1)) return 'It starts, but the screen says “single channel”. With two sticks, the manual names slots A2 and B2. Then the memory runs on two roads at once.';
  if (!p.in.a2) return 'It starts. But the manual asks for slots A2 and B2 when there are two sticks. Move them over.';
  return '';
}

/* ---------- faults ---------- */

export type Fault = 'loose' | 'stickA' | 'stickB' | 'slotA2' | 'slotB2' | 'eps8' | 'video' | 'card' | 'weak' | 'paste' | 'fan' | 'wall' | 'switch' | 'atx24' | 'supply' | 'plug';
const less = (p: Pc, c: CableId): Pc => ({ ...p, cables: drop(p.cables, c) });
export const FAULTS: Record<Fault, { name: string; make: (p: Pc) => Pc; was: string }> = {
  loose: { name: 'A memory stick has come loose', make: (p) => ({ ...p, loose: ['a2'] }), was: 'One stick of memory had come loose. It touched its slot at one end only.' },
  stickA: { name: 'Memory stick 1 is dead', make: (p) => ({ ...p, dead: ['ramA'] }), was: 'Stick 1 was dead. It sat perfectly, and it still did not answer.' },
  stickB: { name: 'Memory stick 2 is dead', make: (p) => ({ ...p, dead: ['ramB'] }), was: 'Stick 2 was dead. It sat perfectly, and it still did not answer.' },
  slotA2: { name: 'Memory slot A2 on the board is dead', make: (p) => ({ ...p, deadSlot: ['a2'] }), was: 'Slot A2 on the board was dead. Both sticks were good.' },
  slotB2: { name: 'Memory slot B2 on the board is dead', make: (p) => ({ ...p, deadSlot: ['b2'] }), was: 'Slot B2 on the board was dead. Both sticks were good.' },
  eps8: { name: 'The processor’s own power plug is out', make: (p) => less(p, 'eps8'), was: 'The processor has a power plug of its own, high up in the corner of the board. It was out, and it is easy to miss.' },
  video: { name: 'The screen is plugged into the wrong socket', make: (p) => ({ ...p, video: 'board' }), was: 'The computer was working the whole time. The screen was plugged into the board, and the picture came out of the card.' },
  card: { name: 'The graphics card is not all the way in', make: (p) => ({ ...p, loose: ['pcie'] }), was: 'The graphics card had come a little way out of its slot.' },
  weak: { name: 'The power supply is too weak', make: (p) => ({ ...p, in: { ...p.in, psu: 'psu450' } }), was: 'The parts need 500 watts when all of them work hard, and this supply gives 450. It shut itself off to protect them.' },
  paste: { name: 'There is no paste under the cooler', make: (p) => ({ ...p, paste: false }), was: 'There was no paste under the cooler. Tiny gaps full of air held the heat back.' },
  fan: { name: 'The cooler’s fan is not plugged in', make: (p) => less(p, 'fan'), was: 'The fan on the cooler was not plugged into the board, so nothing carried the heat away.' },
  wall: { name: 'The socket in the wall is faulty', make: (p) => ({ ...p, wall: true }), was: 'Nothing was wrong with the computer. The socket in the wall made bad contact.' },
  switch: { name: 'The switch on the power supply is off', make: (p) => ({ ...p, psu: false }), was: 'The small switch at the back was off.' },
  atx24: { name: 'The wide plug on the board is out', make: (p) => less(p, 'atx24'), was: 'The wide plug with 24 pins had come off the board, so the board never got any power.' },
  supply: { name: 'The power supply is dead', make: (p) => ({ ...p, dead: [p.in.psu!] }), was: 'The power supply was dead. Everything around it was in order.' },
  plug: { name: 'The plug is out of the wall', make: (p) => ({ ...p, mains: false }), was: 'The plug was out of the wall.' },
};
export const GROUPS = { first: ['loose', 'eps8', 'video', 'card'], second: ['loose', 'stickA', 'stickB', 'slotA2', 'slotB2'], hot: ['weak', 'paste', 'fan', 'wall'], black: ['eps8', 'video', 'card', 'loose'], silent: ['switch', 'atx24', 'supply', 'plug'] } as const satisfies Record<string, Fault[]>;
export type Group = keyof typeof GROUPS;

/** What was seen when these things were done, one line for each. Used to compare what happened with what another cause would have shown. */
export const replay = (from: Pc, did: Do[]): string[] => { let p = from; return did.map((a) => { const r = act(p, a); p = r.pc; return seen(a, r); }); };
/** One line that says all that could be noticed. The numbers on the screen count too. */
export const seen = (a: Do, r: Answer) => `${r.no ?? r.say ?? ''}${a.do === 'power' && r.pc.on ? `|${runs(r.pc).screen.join('|')}` : ''}`;
/** The causes that these observations leave open. */
export const left = (among: readonly Fault[], base: Pc, did: Do[], saw: string[], chosen: number[]): Fault[] => among.filter((f) => { const as = replay(FAULTS[f].make(base), did); return chosen.every((i) => as[i] === saw[i]); });
/** Observations worth writing down: at least one of the causes would have looked different. */
export const telling = (among: readonly Fault[], base: Pc, did: Do[]): number[] => { const all = among.map((f) => replay(FAULTS[f].make(base), did)); return did.map((_, i) => i).filter((i) => new Set(all.map((x) => x[i])).size > 1); };
/** Mended: it starts, and it holds out when it has to work hard. */
export const mended = (p: Pc) => { const q = { ...p, on: false }, r = runs(q); return r.good && load(q).ok; };
