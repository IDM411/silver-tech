import type { CaseDef } from './engine/types';
import base from '../content/cases/silent-workstation/case.yaml';
import evidence from '../content/cases/silent-workstation/evidence.yaml';
import theories from '../content/cases/silent-workstation/theories.yaml';
import characters from '../content/cases/silent-workstation/characters.yaml';
import volumes from '../content/cases/silent-workstation/files.yaml';
import report from '../content/cases/silent-workstation/report.yaml';

export const silentWorkstation = { ...(base as object), evidence, theories, characters, volumes, ...(report as object) } as CaseDef;
