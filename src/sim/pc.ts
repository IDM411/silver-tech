/** A desktop computer that can be taken apart, put together and switched on. What it does depends only on what is in it. */
export type PartId = 'cpu5' | 'cpu1700' | 'cooler' | 'ramA' | 'ramB' | 'ram4' | 'ssd' | 'gpu';
export type SlotId = 'cpu' | 'cooler' | 'a1' | 'a2' | 'b1' | 'b2' | 'm2' | 'pcie';
export type CableId = 'atx24' | 'eps8' | 'pcie8';
export interface Pc {
  panel: boolean; mains: boolean; /** The switch on the power supply. */ psu: boolean; strap: boolean; paste: boolean;
  in: Partial<Record<SlotId, PartId>>;
  /** In its place, but not pushed home. */
  loose: SlotId[]; cables: CableId[]; on: boolean;
}
type Kind = 'cpu' | 'cooler' | 'ram' | 'ssd' | 'gpu';
export const PARTS: Record<PartId, { name: string; kind: Kind; look: string }> = {
  cpu5: { name: 'Processor, AM5', kind: 'cpu', look: 'A metal lid the size of a stamp. Underneath there are flat gold points and no pins. “Socket AM5.”' },
  cpu1700: { name: 'Processor, LGA 1700', kind: 'cpu', look: 'From another maker, and a little longer than it is wide. “Socket LGA 1700.”' },
  cooler: { name: 'Cooler with fan', kind: 'cooler', look: 'Thin metal plates that lead the heat away, and a fan that blows through them. The flat copper foot sits on the processor.' },
  ramA: { name: 'Memory, DDR5, first stick', kind: 'ram', look: '“DDR5 DIMM, 16 GB.” There is a notch near the middle of the gold edge.' },
  ramB: { name: 'Memory, DDR5, second stick', kind: 'ram', look: '“DDR5 DIMM, 16 GB.” The twin of the first one.' },
  ram4: { name: 'Memory, DDR4', kind: 'ram', look: '“DDR4 DIMM, 16 GB.” As long as the others. Its notch is in a slightly different place.' },
  ssd: { name: 'Drive, M.2 NVMe', kind: 'ssd', look: 'As small as a stick of chewing gum. Windows is already on it.' },
  gpu: { name: 'Graphics card', kind: 'gpu', look: 'Two fans, and a socket of its own for power. It is hungry.' },
};
export const SLOTS: Record<SlotId, { name: string; kind: Kind }> = {
  cpu: { name: 'Processor socket', kind: 'cpu' }, cooler: { name: 'Cooler mount, around the processor', kind: 'cooler' },
  a1: { name: 'Memory slot A1', kind: 'ram' }, a2: { name: 'Memory slot A2', kind: 'ram' }, b1: { name: 'Memory slot B1', kind: 'ram' }, b2: { name: 'Memory slot B2', kind: 'ram' },
  m2: { name: 'M.2 slot', kind: 'ssd' }, pcie: { name: 'Long PCIe slot', kind: 'gpu' },
};
export const CABLES: Record<CableId, { name: string; to: string }> = {
  atx24: { name: 'Wide 24-pin plug', to: 'the board' }, eps8: { name: '8-pin plug for the processor', to: 'the corner of the board beside the processor' }, pcie8: { name: '8-pin plug for the graphics card', to: 'the graphics card' },
};
export const isPart = (x: string): x is PartId => x in PARTS;
export const isSlot = (x: string): x is SlotId => x in SLOTS;
export const isCable = (x: string): x is CableId => x in CABLES;
export const slotOf = (p: Pc, id: PartId) => (Object.keys(p.in) as SlotId[]).find((s) => p.in[s] === id);

export type Do = { do: 'panel' | 'mains' | 'psu' | 'strap' | 'paste' | 'power' } | { do: 'put'; part: PartId; slot: SlotId } | { do: 'take' | 'push'; slot: SlotId } | { do: 'cable'; cable: CableId };
/** `no` says why nothing happened, `say` tells what did. */
export interface Answer { pc: Pc; no?: string; say?: string }

const drop = <T,>(list: T[], x: T) => list.filter((y) => y !== x);
export function act(p: Pc, a: Do): Answer {
  const no = (t: string): Answer => ({ pc: p, no: t }), yes = (x: Partial<Pc>, say: string): Answer => ({ pc: { ...p, ...x }, say });
  if (a.do === 'panel') return yes({ panel: !p.panel }, p.panel ? 'Two screws at the back, and the side comes off.' : 'The side is on again.');
  if (a.do === 'strap') return yes({ strap: !p.strap }, p.strap ? 'The strap is off.' : 'The strap joins you to the metal of the case. A spark that you would not even feel can kill a part, and now it cannot build up.');
  if (a.do === 'mains') return yes({ mains: !p.mains, on: false }, p.mains ? 'The plug is out.' : 'The plug is in.');
  if (a.do === 'psu') return yes({ psu: !p.psu, on: false }, p.psu ? 'The power supply is switched off at the back.' : 'The power supply is switched on at the back.');
  if (a.do === 'power') return p.on ? yes({ on: false }, 'It is off.') : { pc: { ...p, on: runs({ ...p, on: true }).lit } };
  // Everything from here on needs a hand inside the case.
  if (p.panel) return no('The side panel is in the way. Take it off first.');
  if (p.mains) return no('Stop. The plug is still in the wall. Pull it out before you put a hand in there.');
  if (!p.strap) return no('Wait. Put on the wrist strap first. A spark that you would not even feel can kill a part.');
  if (a.do === 'cable') {
    if (a.cable === 'pcie8' && p.in.pcie !== 'gpu') return no('There is no graphics card yet to plug it into.');
    const has = p.cables.includes(a.cable);
    return yes({ cables: has ? drop(p.cables, a.cable) : [...p.cables, a.cable] }, has ? 'You press the little clip and pull. The plug comes out.' : 'The little clip snaps shut over the plug.');
  }
  if (a.do === 'paste') {
    if (!p.in.cpu) return no('Paste goes on top of the processor, and there is none in the socket.');
    if (p.in.cooler) return no('The cooler is in the way. The paste belongs between it and the processor.');
    return p.paste ? yes({ paste: false }, 'You wipe the old paste off with a cloth. The lid shines.') : yes({ paste: true }, 'A drop as big as a pea. The cooler will press it flat and close the gaps that you cannot see.');
  }
  if (a.do === 'push') return p.loose.includes(a.slot) ? yes({ loose: drop(p.loose, a.slot) }, 'It moves a little, and then it clicks. It was not all the way in.') : { pc: p, say: 'It sits tight already.' };
  if (a.do === 'take') {
    const id = p.in[a.slot];
    if (!id) return no('There is nothing in there.');
    if (a.slot === 'cpu' && p.in.cooler) return no('The cooler sits on top of it. Take that off first.');
    if (a.slot === 'pcie' && p.cables.includes('pcie8')) return no('Its power cable is still plugged in. Pull that out first.');
    const { [a.slot]: _, ...rest } = p.in;
    return yes({ in: rest, loose: drop(p.loose, a.slot), ...(a.slot === 'cooler' ? { paste: false } : {}) }, a.slot === 'cooler' ? (p.paste ? 'It comes off with a little twist. You wipe away the old paste: it is used only once.' : 'It comes off easily. The top of the processor is bare metal, clean and dry.') : `${PARTS[id].name}: out, and on the mat.`);
  }
  if (a.do !== 'put') return { pc: p };
  const part = PARTS[a.part], slot = SLOTS[a.slot];
  if (part.kind !== slot.kind) return no(`That does not belong there. ${WHERE[part.kind]}`);
  if (p.in[a.slot]) return no('There is something in there already.');
  if (a.part === 'cpu1700') return no('It does not fit. This board has an AM5 socket, and this processor was made for LGA 1700. Never push: the thin contacts bend.');
  if (a.part === 'ram4') return no('The notch does not meet the ridge in the slot. This board takes DDR5, and this is DDR4. Do not force it.');
  if (a.slot === 'cooler' && !p.in.cpu) return no('There is no processor yet for it to cool.');
  const was = slotOf(p, a.part);
  if (was) return no('It is in the computer already. Take it out first.');
  return yes({ in: { ...p.in, [a.slot]: a.part } }, { cpu: 'It drops in by its own weight, with the little triangle at the corner. The lever holds it.', cooler: p.paste ? 'Four screws, crosswise, a little at a time. The paste spreads out underneath.' : 'Four screws, crosswise. Metal on metal.', ram: 'Both ends click.', ssd: 'It slides in at a slant. You lay it flat and fasten one tiny screw.', gpu: 'The long edge goes in, and the clip at the end snaps.' }[part.kind]);
}
const WHERE: Record<Kind, string> = { cpu: 'A processor goes into the square socket with the lever.', cooler: 'The cooler goes on top of the processor.', ram: 'Memory goes into one of the four long, thin slots beside the processor.', ssd: 'This drive goes into the short, flat M.2 slot, lying down.', gpu: 'A graphics card goes into the long PCIe slot.' };

/** The four small lamps on the board. The one that stays lit names the part that the start got stuck at. */
export type Lamp = 'CPU' | 'DRAM' | 'VGA' | 'BOOT';
export interface Run { /** It keeps running. */ lit: boolean; fans: boolean; lamp?: Lamp; screen: string[]; picture: boolean; good: boolean; tell: string }
export function runs(p: Pc): Run {
  const has = (s: SlotId) => !!p.in[s] && !p.loose.includes(s), ram = (['a1', 'a2', 'b1', 'b2'] as const).filter(has);
  const r = (x: Partial<Run> & { tell: string }): Run => ({ lit: true, fans: true, screen: [], picture: false, good: false, ...x });
  const dead = (tell: string) => r({ lit: false, fans: false, tell });
  if (!p.mains) return dead('Nothing at all. No light, no sound.');
  if (!p.psu) return dead('Nothing at all. No light, no sound.');
  if (!p.cables.includes('atx24')) return dead('Nothing at all. No light, no sound.');
  if (!p.cables.includes('eps8')) return r({ lamp: 'CPU', tell: 'The fans turn. The screen stays black, and on the board the lamp marked CPU stays lit.' });
  if (!has('cpu')) return r({ lamp: 'CPU', tell: 'The fans turn. The screen stays black, and on the board the lamp marked CPU stays lit.' });
  if (!has('cooler')) return dead('It comes on, and after a few seconds it turns itself off. The processor was getting far too hot.');
  if (!ram.length) return r({ lamp: 'DRAM', tell: 'The fans turn. The screen stays black, and on the board the lamp marked DRAM stays lit.' });
  if (has('pcie') && !p.cables.includes('pcie8')) return r({ lamp: 'VGA', picture: true, screen: ['PLEASE POWER DOWN AND CONNECT THE PCIe', 'POWER CABLE(S) FOR THIS GRAPHICS CARD'], tell: 'There is a picture, and it is a complaint.' });
  if (p.in.pcie && !has('pcie')) return r({ lamp: 'VGA', tell: 'The fans turn, except the two on the graphics card. The screen stays black, and the lamp marked VGA stays lit.' });
  const post = ['BoardWright B650M      UEFI 2.10', `Processor     AM5, 8 cores    ${p.paste ? '45' : '95'} C`, `Memory        ${ram.length * 16} GB DDR5${p.in.a2 && p.in.b2 && has('a2') && has('b2') ? ', dual channel' : ', single channel'}`, `Graphics      ${has('pcie') ? 'PCIe card, 8 GB' : 'inside the processor'}`, `Drive         ${has('m2') ? 'NVMe, 1 TB' : 'none found'}`];
  if (!p.paste) return { ...dead('It starts, and for a while all is well. After four minutes it turns itself off. The last thing on the screen was the temperature.'), picture: true, screen: [...post, '', 'Processor too hot. Shutting down.'] };
  if (!has('m2')) return r({ lamp: 'BOOT', picture: true, screen: [...post, '', 'No bootable device found.', 'Insert a boot device and press a key.'], tell: 'It starts, and then it does not know what to start.' });
  return r({ good: true, picture: true, screen: [...post, '', 'Starting Windows ...'], tell: 'One short beep. Windows starts.' });
}
/** What a finished computer needs, beyond starting. */
export function wants(p: Pc): string {
  if (!p.in.pcie) return 'It starts. But the architect draws houses in three dimensions, and the graphics card is still on the mat.';
  if (!(p.in.a2 && p.in.b2)) return p.in.a1 && p.in.b1 ? 'It starts. The board\'s manual asks for slots A2 and B2 when there are two sticks. Move them over.' : 'It starts, on one road only. The two sticks belong in A2 and B2, the pair that the manual names. Then the memory runs on two roads at once (dual channel).';
  return '';
}

const empty: Pc = { panel: true, mains: false, psu: true, strap: false, paste: false, in: {}, loose: [], cables: [], on: false };
const whole: Pc = { ...empty, mains: true, paste: true, in: { cpu: 'cpu5', cooler: 'cooler', a2: 'ramA', b2: 'ramB', m2: 'ssd', pcie: 'gpu' }, cables: ['atx24', 'eps8', 'pcie8'] };
export interface Call { id: string; who: string; ask: string; start: Pc; was: string; hint: string }
/** The first is the job in the book. The others are faults to find. */
export const calls: Call[] = [
  { id: 'build', who: 'An architect', ask: 'An architect has ordered a computer for drawing houses. All the parts are on the mat, and two that do not belong are among them. Build it, plug it in and switch it on.', start: empty, was: '', hint: 'Start with the processor. Then paste, cooler, memory in A2 and B2, the drive, the card, and the three power plugs.' },
  { id: 'memory', who: 'A bookseller', ask: '“I cleaned it inside, very carefully. Now the fans turn, and the screen stays black.”', start: { ...whole, loose: ['a2', 'b2'] }, was: 'The memory had come loose. The lamp marked DRAM told you so. It is one of the most common faults after somebody has worked inside.', hint: 'Look at which lamp on the board stays lit. Then pull the plug, open it, and press that part in.' },
  { id: 'processor-power', who: 'A student', ask: '“I built it myself! The fans turn, and there is no picture.”', start: { ...whole, cables: ['atx24', 'pcie8'] }, was: 'The processor has a power plug of its own, high up in the corner. It is hard to see, and beginners often forget it.', hint: 'The lamp marked CPU stays lit. The processor needs to be there, and it needs its own power.' },
  { id: 'heat', who: 'A baker', ask: '“It starts well. After a few minutes it goes off, every time. My nephew fitted a new cooler last week.”', start: { ...whole, paste: false }, was: 'There was no paste under the new cooler. Tiny gaps full of air held the heat back.', hint: 'It is too hot. Pull the plug, take off the cooler and look at the top of the processor.' },
  { id: 'card', who: 'A film-maker', ask: '“Since we moved the office there is only a line of white text on the screen.”', start: { ...whole, cables: ['atx24', 'eps8'] }, was: 'The graphics card had lost its power plug on the move. The text on the screen said exactly that.', hint: 'Read what the screen says. It means just that.' },
  { id: 'drive', who: 'A teacher', ask: '“It says that it cannot find anything to start. Yesterday it could.”', start: { ...whole, loose: ['m2'] }, was: 'The little drive had slipped out of its slot. Nothing on it was lost.', hint: 'The lamp marked BOOT stays lit. Windows lives on the drive, and the drive sits in the M.2 slot.' },
  { id: 'switch', who: 'A dentist', ask: '“It is quite dead. No light, no sound. The cleaner was behind the desk this morning.”', start: { ...whole, psu: false }, was: 'The small switch at the back of the power supply was off. Always look from the wall inwards before you open anything.', hint: 'Do not open it yet. What does the power pass on its way in?' },
];
/** Which call to give: the job in its book, and one of the faults when it comes back as practice. */
export const callFor = (seed: string) => (seed.startsWith('practice') ? calls[1 + [...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % (calls.length - 1)] : calls[0]);
