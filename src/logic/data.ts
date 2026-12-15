// Typed views of the editable data files. Update the JSON files, not this one.
import factsJson from '../data/program-facts.json';
import rulesJson from '../data/sweet-spots.json';
import type { Facts, Rule } from './types';

export const FACTS = factsJson as unknown as Facts;
export const RULES = rulesJson as unknown as Rule[];
