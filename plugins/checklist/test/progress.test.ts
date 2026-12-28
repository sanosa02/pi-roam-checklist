import assert from "node:assert/strict";
import { it } from "node:test";
import type { Step } from "../contract.ts";
import { dropped, progress } from "../progress.ts";

const step = (text: string, status: Step["status"]): Step => ({ text, status });

it("counts a skipped step apart", () => {
	assert.deepEqual(progress([step("a", "done"), step("b", "skipped"), step("c", "pending")]), {
		done: 1,
		total: 2,
		skipped: 1,
	});
});

it("reports every step left out, done ones too", () => {
	const old = [step("a", "done"), step("b", "active"), step("c", "skipped")];
	assert.deepEqual(dropped(old, []), ["a", "b", "c"]);
	assert.deepEqual(dropped(old, [step("a", "done"), step("b", "done"), step("c", "skipped")]), []);
	assert.deepEqual(dropped([step("a", "done"), step("a", "pending")], [step("a", "done")]), ["a"]);
});
