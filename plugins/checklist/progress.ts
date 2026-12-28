// How far a list got, and the rule that no step disappears from it unseen.
import type { Step } from "./contract.ts";

/** Steps done, steps that count (a skipped one doesn't), and steps skipped. */
export function progress(steps: readonly Step[]): { done: number; total: number; skipped: number } {
	const skipped = steps.filter((step) => step.status === "skipped").length;
	const done = steps.filter((step) => step.status === "done").length;
	return { done, total: steps.length - skipped, skipped };
}

/** The steps of `old` that `next` leaves out, by their text, whatever their status. */
export function dropped(old: readonly Step[], next: readonly Step[]): string[] {
	const left = next.map((step) => step.text);
	return old.flatMap((step) => {
		const at = left.indexOf(step.text);
		if (at === -1) return [step.text];
		left.splice(at, 1);
		return [];
	});
}
