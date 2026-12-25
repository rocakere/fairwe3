export const RETIRED_MINTS = new Set<string>([
  '6rJ2yXLVbuyhNQrJBdCYgQEXw7tcyojqiqYYfKMnPGAs',
]);

export const RETIRED_POOLS = new Set<string>([
  '4a6PFxN7e1xd9rSraKdPy7UxYHuXgLU7addcxCwLfcSK',
]);

export function isRetiredMint(mint: string): boolean {
  return RETIRED_MINTS.has(mint);
}

export function isRetiredPool(pool: string, mint?: string): boolean {
  return RETIRED_POOLS.has(pool) || (!!mint && RETIRED_MINTS.has(mint));
}