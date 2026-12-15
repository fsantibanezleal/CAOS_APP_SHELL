/** Environment text is validated before a scheduling cap is returned. */
export function gateTestConcurrency(value: string | undefined): number | undefined;
/** Both untrusted numeric inputs are validated; invalid values throw. */
export function gateTestGroupConcurrency(cap: unknown, defaultLimit: unknown): number;
export function gateTestWorkRoot(value: string | undefined): string;
