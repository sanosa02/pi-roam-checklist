// The rule that makes the checklist used: a request that runs on past a few tool calls is held back once until there is
// a list; a short one, and one that set a list, are never touched.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [ROOT] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

const work = () => fauxToolCall("codemode", { code: 'return "worked";' });
const list = () => fauxToolCall("checklist__plan__update", { steps: [{ text: "Do it", status: "active" }] });

/** Runs one request making `calls` one at a time; each call's answer as the model read it. */
async function run(calls: readonly ReturnType<typeof fauxToolCall>[]): Promise<string[]> {
	h.respond([
		...calls.map((call) => fauxAssistantMessage([call], { stopReason: "toolUse" })),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	await h.ask("Do the work.", context);
	return h.results().map((result) => result.text);
}

const held = (answers: readonly string[]) => answers.map((each) => each.includes("work of several steps"));

it("leaves short work alone", { timeout: 60_000 }, async () => {
	assert.deepEqual(held(await run([work(), work(), work()])), [false, false, false]);
});

it("holds the fourth call back once, then lets the work go on", { timeout: 60_000 }, async () => {
	assert.deepEqual(held(await run([work(), work(), work(), work(), work()])), [false, false, false, true, false]);
});

it("lets long work through once there is a list, and asks again for a new request", { timeout: 60_000 }, async () => {
	const first = await run([list(), work(), work(), work(), work()]);
	assert.deepEqual(held(first), [false, false, false, false, false]);
	assert.match(first[0]!, /"total":1/);
	const second = await run([work(), work(), work(), work()]);
	assert.deepEqual(held(second).slice(-4), [false, false, false, true]);
});
