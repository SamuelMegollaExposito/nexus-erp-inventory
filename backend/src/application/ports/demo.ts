/** Restores the public demo to its original dataset. */
export interface DemoDataResetter {
  /**
   * @description Atomically replaces every business record with fresh demo data.
   * @returns A promise resolved once the new dataset is committed.
   */
  reset(): Promise<void>;
}
