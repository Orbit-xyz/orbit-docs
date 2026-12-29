import type { Locator } from '@playwright/test';

/** Waits until React owns the input. Anything typed earlier is lost or ignored. */
export async function hydrated(input: Locator) {
  await input.waitFor();
  const handle = await input.elementHandle();
  await input.page().waitForFunction(
    (element) => Object.keys(element ?? {}).some((key) => key.startsWith('__reactProps')),
    handle,
  );
  return input;
}
