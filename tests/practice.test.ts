import { describe, expect, it } from 'vitest';
import { lessons, loadProfile, newProfile, openProfile } from '../src/curriculum/curriculum';
import { drills, due, help, mark, pairs, practise, round, strength, TOP } from '../src/curriculum/practice';
import { SIM_OBS } from '../src/engine/validate';
import { cases } from '../src/cases';
import { guideOf } from '../src/guide';

const steps = cases.flatMap((c) => guideOf(c.id).steps), pcs = cases.flatMap((c) => (c.net?.pcs ?? []).flatMap((p) => ['config', 'released', 'renewed'].map((o) => `net.${p.id}.${o}`)));

const DAY = 86400000, all = drills.flatMap((d) => d.unlock);
const d = (id: string) => drills.find((x) => x.id === id)!;
describe('practice', () => {
  it('has jobs that refer to real lessons and events, and one right answer each', () => {
    for (const x of drills) {
      expect(lessons.map((l) => l.id), x.id).toContain(x.lesson); x.unlock.forEach((o) => expect([...SIM_OBS, ...pcs], `${x.id} ${o}`).toContain(o));
      if (x.options) expect(x.options.filter((o) => o.ok), x.id).toHaveLength(1);
      else { expect(mark(x, x.show!).ok, x.id).toBe(true); expect(mark(x, x.gap!).ok, x.id).toBe(false); expect(x.parts!.length && x.hint, x.id).toBeTruthy(); }
    }
    // A new setting every time, never the line that the guide already gave. Some commands have nothing in them that could be different.
    for (const x of drills.filter((y) => y.show && !['volumes', 'ipall', 'iprelease', 'iprenew', 'neighbours'].includes(y.id))) expect(steps.some((t) => t.cmd === x.show), x.id).toBe(false);
  });
  it('accepts other correct ways of typing a line', () => {
    const good: [string, string][] = [['smart', 'sudo smartctl  --all /dev/sdc'], ['image', 'dd of=rescue.img bs=4M if=/dev/sdc status=progress'], ['hash', 'sha256sum rescue.img /dev/sdc'], ['mount', 'mount -r /dev/sdc1 /mnt/usb/'], ['mount', 'mount /dev/sdc1 /mnt/usb -o ro'], ['list', 'ls -la /mnt/usb'], ['volumes', 'LIST VOL'], ['letter', 'assign letter=t:'], ['bootfiles', 'bcdboot d:\\windows /f uefi /s t:']];
    for (const [id, line] of good) expect(mark(d(id), line).ok, line).toBe(true);
  });
  it('refuses wrong lines, and says why the dangerous ones are dangerous', () => {
    const bad: [string, string, RegExp | null][] = [['image', 'dd if=rescue.img of=/dev/sdc bs=4M', /write over/], ['mount', 'mount /dev/sdc1 /mnt/usb', /lets files be changed/], ['mount', 'mount -o ro /dev/sdc /mnt/usb', /whole drive/], ['parts', 'fdisk /dev/sdc', /editing/], ['smart', 'smartctl -a /dev/sdb', null], ['hash', 'sha256sum /dev/sdc', null], ['bootfiles', 'bcdboot T:\\Windows /s D: /f UEFI', /where Windows is/], ['list', 'LS -l /mnt/usb', null]];
    for (const [id, line, why] of bad) { const r = mark(d(id), line); expect(r.ok, line).toBe(false); if (why) expect(r.note, line).toMatch(why); }
  });
  it('takes help away step by step, then waits longer each time', () => {
    let p = newProfile(), now = 1000; const x = d('smart');
    expect(help(p, x)).toBe(0); p = practise(p, x, true, now); expect(help(p, x)).toBe(1); p = practise(p, x, true, now); expect(help(p, x)).toBe(2); expect(due(p, x.unlock, now)).toContain(x);
    for (const days of [1, 3, 7, 21, 21]) { p = practise(p, x, true, now); expect(p.drills!.smart.due - now).toBe(days * DAY); expect(due(p, x.unlock, now + days * DAY - 1)).not.toContain(x); now += days * DAY; expect(due(p, x.unlock, now)).toContain(x); }
    expect(strength(p, 'smart')).toBe(TOP);
    // Forgetting brings the help back.
    p = practise(p, x, false, now); expect(help(p, x)).toBe(1); expect(due(p, x.unlock, now)).toContain(x);
  });
  it('gives four skills at a time, and none that the case has not reached', () => {
    expect(round(newProfile(), [], 1)).toEqual([]); expect(round(newProfile(), ['smart.health'], 1).map((x) => x.id)).toEqual(['smart']); expect(round(newProfile(), all, 1)).toHaveLength(4);
  });
  it('never throws away a damaged record in silence', () => {
    const good = JSON.stringify({ ...newProfile(), solo: ['smart'] });
    expect(openProfile(good, null)).toMatchObject({ damaged: null, restored: false, profile: { solo: ['smart'] } }); expect(openProfile(null, good).damaged).toBeNull();
    for (const bad of ['{', '{"v":1}', '{"v":1,"proofs":{},"read":[],"met":5}', '{"v":1,"proofs":[],"read":[]}', '{"v":1,"proofs":{},"read":[],"solo":[3]}', 'null']) { expect(openProfile(bad, good), bad).toMatchObject({ damaged: bad, restored: true, profile: { solo: ['smart'] } }); expect(openProfile(bad, 'x'), bad).toMatchObject({ damaged: bad, restored: false, profile: newProfile() }); }
  });
  it('reads a record from before practice existed', () => { const old = loadProfile('{"v":1,"proofs":{"uefi":{"apply":5}},"read":[]}'); expect(strength(old, 'smart')).toBe(0); expect(practise(old, d('smart'), true, 1).proofs).toEqual(old.proofs); });
  it('explains look-alikes at the step where they meet', () => { for (const t of steps.filter((x) => x.pair)) expect(pairs.map((x) => x.id)).toContain(t.pair); expect(steps.filter((x) => x.pair)).toHaveLength(pairs.length); });
});
