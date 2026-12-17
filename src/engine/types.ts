export type Conf = 'sure' | 'think' | 'guess';
export type Form = 'S' | 'K' | 'Sr' | 'Kr' | 'S3' | 'K3';
export type Code = 'K' | 'A' | 'B' | 'C' | 'D';
export type McqKind = 'right' | 'neighbour' | 'other';

export interface Item { f: Form; t: string; v: boolean }
export interface Fact {
  id: number;
  unit: number;
  trap: string;
  kind: string;
  quote: string;
  pastq: string;
  items: Item[];
  trapword: string | null;
  neigh: string | null;
  mcq: [string, [string, McqKind][]] | null;
  edited: boolean;
}
export interface Content {
  units: string[];
  facts: Fact[];
  newN: Record<string, { t: string; quote: string }>;
}
export interface Answer { correct: boolean; conf: Conf }
export type Answers = Partial<Record<Form, Answer>>;
export interface Diagnosis { code: Code; post: Record<Code, number>; sure: number; why: string[] }
