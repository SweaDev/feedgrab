/** Rounds to 4 decimals, the precision of every score feedgrab reports (determinism). */
export const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
