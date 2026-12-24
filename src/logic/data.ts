// Typed views of the editable data files. Update the JSON files, not this one.
import factsJson from '../data/program-facts.json';
import rulesJson from '../data/sweet-spots.json';
import airlinesJson from '../data/airline-partners.json';
import type { AirlinePartners, Facts, Rule } from './types';

export const FACTS = factsJson as unknown as Facts;
export const AIRLINES = airlinesJson as AirlinePartners[];
export const RULES = rulesJson as unknown as Rule[];
