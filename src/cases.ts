/** Every case in the game, in the order they are meant to be played. */
import type { CaseDef } from './engine/types';
import base1 from '../content/cases/silent-workstation/case.yaml';
import evidence1 from '../content/cases/silent-workstation/evidence.yaml';
import theories1 from '../content/cases/silent-workstation/theories.yaml';
import characters1 from '../content/cases/silent-workstation/characters.yaml';
import volumes1 from '../content/cases/silent-workstation/files.yaml';
import report1 from '../content/cases/silent-workstation/report.yaml';
import base2 from '../content/cases/second-doorman/case.yaml';
import evidence2 from '../content/cases/second-doorman/evidence.yaml';
import theories2 from '../content/cases/second-doorman/theories.yaml';
import characters2 from '../content/cases/second-doorman/characters.yaml';
import net2 from '../content/cases/second-doorman/net.yaml';
import report2 from '../content/cases/second-doorman/report.yaml';

export const silentWorkstation = { ...(base1 as object), evidence: evidence1, theories: theories1, characters: characters1, volumes: volumes1, ...(report1 as object) } as CaseDef;
export const secondDoorman = { volumes: {}, parts: [], firmwareLog: [], ...(base2 as object), evidence: evidence2, theories: theories2, characters: characters2, net: net2, ...(report2 as object) } as unknown as CaseDef;

export const cases = [silentWorkstation, secondDoorman];
export const caseOf = (id: string) => cases.find((c) => c.id === id);
