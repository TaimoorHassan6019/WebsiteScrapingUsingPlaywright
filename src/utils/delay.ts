/**
 * Returns a random integer between min and max (inclusive).
 */
export function randomDelay(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Sleeps for a random duration within the configured delay range.
 */
export async function sleep(min: number, max: number): Promise<void> {
  const ms = randomDelay(min, max);
  return new Promise((resolve) => setTimeout(resolve, ms));
}
