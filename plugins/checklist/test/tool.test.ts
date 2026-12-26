// The agents' update tool through a real worker (testHarness): a script sets the session's checklist, a second call
// updates that same checklist and bumps its revision, and the steps set stay in the checklist.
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

it("sets a session's checklist, then updates the same one", async () => {
	h.respond([
		fauxAssistantMessage(
			[
				fauxToolCall("codemode", {
					code:
						"const first = await tools.checklist__plan__update({ steps: [" +
						'{ text: "Read the code", status: "active" }, ' +
						'{ text: "Change it", status: "pending" }' +
						"] }); " +
						"const second = await tools.checklist__plan__update({ steps: [" +
						'{ text: "Read the code", status: "done" }, ' +
						'{ text: "Change it", status: "active" }' +
						"] }); " +
						"return { first, second };",
				}),
			],
			{ stopReason: "toolUse" },
		),
		fauxAssistantMessage([fauxText("Updated the checklist.")]),
	]);
	assert.equal((await h.ask("Do the work.", context)).status, "done");

	const said = h.results()[0];
	assert.ok(said !== undefined, "the script's answer reached the model");
	const out = JSON.parse(said.text.slice(said.text.indexOf("{"))) as {
		first: { plan: string; revision: number; done: number; total: number };
		second: { plan: string; revision: number; done: number; total: number };
	};
	assert.deepEqual([out.first.revision, out.first.done, out.first.total], [1, 0, 2]);
	assert.equal(out.second.plan, out.first.plan, "the second call updates the session's checklist");
	assert.deepEqual([out.second.revision, out.second.done, out.second.total], [2, 1, 2]);
});
