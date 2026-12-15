/**
 * Deterministic, fixture-only SPL mint identifiers. They are base58-shaped so the
 * on-chain activity fixtures stay stable across runs without pretending to be a
 * real token registry.
 */
const MINT_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MINT_LENGTH = 44;

export function fixtureMint(narrativeSlug: string, index: number): string {
  const seed = `${narrativeSlug}:${index}`;
  let hash = 0x811c9dc5;
  let mint = "";
  for (let position = 0; position < MINT_LENGTH; position += 1) {
    for (const character of seed) {
      hash ^= (character.codePointAt(0) ?? 0) + position;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    const alphabetIndex = hash % MINT_ALPHABET.length;
    mint += MINT_ALPHABET[alphabetIndex] ?? "1";
  }
  return mint;
}

export function fixtureMints(narrativeSlug: string, count: number): readonly string[] {
  return Array.from({ length: count }, (_, index) => fixtureMint(narrativeSlug, index));
}
