/** Tells causes apart by replaying what the player did on a machine with each of them. Any simulation with an `act` and a `seen` can use it. */
export interface Fault0<S> { name: string; make: (s: S) => S; was: string }
export interface Reply<S> { pc: S; no?: string; say?: string }
export function compare<S, D, F extends string>(act: (s: S, a: D) => Reply<S>, seen: (a: D, r: Reply<S>) => string, faults: Record<F, Fault0<S>>) {
  /** What was seen when these things were done, one line for each. Used to compare what happened with what another cause would have shown. */
  const replay = (from: S, did: D[]): string[] => { let p = from; return did.map((a) => { const r = act(p, a); p = r.pc; return seen(a, r); }); };
  return {
    replay,
    /** The causes that these observations leave open. */
    left: (among: readonly F[], base: S, did: D[], saw: string[], chosen: number[]): F[] => among.filter((f) => { const as = replay(faults[f].make(base), did); return chosen.every((i) => as[i] === saw[i]); }),
    /** Observations worth writing down: at least one of the causes would have looked different. */
    telling: (among: readonly F[], base: S, did: D[]): number[] => { const all = among.map((f) => replay(faults[f].make(base), did)); return did.map((_, i) => i).filter((i) => new Set(all.map((x) => x[i])).size > 1); },
  };
}
