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
						'{ text: "Change it", status: "active", activeForm: "Changing it" }' +
						"] }); " +
						"const current = await tools.checklist__plan__list({}); " +
						"return { first, second, current };",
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
		current: {
			revision: number;
			steps: { text: string; status: string; activeForm?: string }[];
			done: number;
			total: number;
		};
	};
	assert.deepEqual([out.first.revision, out.first.done, out.first.total], [1, 0, 2]);
	assert.equal(out.second.plan, out.first.plan, "the second call updates the session's checklist");
	assert.deepEqual([out.second.revision, out.second.done, out.second.total], [2, 1, 2]);
	assert.deepEqual(out.current, {
		revision: 2,
		steps: [
			{ text: "Read the code", status: "done" },
			{ text: "Change it", status: "active", activeForm: "Changing it" },
		],
		done: 1,
		total: 2,
		skipped: 0,
	});
});

it("reads an empty checklist before the first update", async () => {
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code: "return await tools.checklist__plan__list({});" })], {
			stopReason: "toolUse",
		}),
		fauxAssistantMessage([fauxText("Read the checklist.")]),
	]);
	assert.equal((await h.ask("Read the checklist.", context)).status, "done");

	const said = h.results()[0];
	assert.ok(said !== undefined, "the script's answer reached the model");
	const out = JSON.parse(said.text.slice(said.text.indexOf("{"))) as {
		revision: number;
		steps: unknown[];
		done: number;
		total: number;
	};
	assert.deepEqual(out, { revision: 0, steps: [], done: 0, total: 0, skipped: 0 });
});

const set = (...steps: [text: string, status: string][]) =>
	fauxToolCall("checklist__plan__update", { steps: steps.map(([text, status]) => ({ text, status })) });

/** One request making `calls` one at a time; its results, as the model read them. */
async function request(...calls: ReturnType<typeof fauxToolCall>[]): Promise<string[]> {
	const before = h.results().length;
	h.respond([
		...calls.map((call) => fauxAssistantMessage([call], { stopReason: "toolUse" })),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	await h.ask("Do the work.", context);
	return h
		.results()
		.slice(before)
		.map((result) => result.text);
}

const read = () => fauxToolCall("codemode", { code: "return await tools.checklist__plan__list({});" });

it("refuses to drop an unfinished step, and takes it as skipped", { timeout: 60_000 }, async () => {
	const [, refused, kept, marked, again] = await request(
		set(["Fix it", "active"], ["Add tests", "pending"]),
		set(["Fix it", "done"]),
		read(),
		set(["Fix it", "done"], ["Add tests", "skipped"]),
		set(["Fix it", "done"]),
	);
	assert.match(refused!, /not updated: "Add tests" would disappear/);
	assert.match(kept!, /"revision": ?1,/, "a refused update changes nothing");
	assert.match(marked!, /"done":1,"total":1,"skipped":1/);
	assert.match(again!, /would disappear/, "a skipped step stays too");
});

it("refuses a drop made by a script", { timeout: 60_000 }, async () => {
	const [answer] = await request(
		fauxToolCall("codemode", {
			code:
				'await tools.checklist__plan__update({ steps: [{ text: "Fix it", status: "active" }] }); ' +
				"return await tools.checklist__plan__update({ steps: [] });",
		}),
	);
	assert.match(answer!, /would disappear/);
});

it("lets the next request start a fresh list", { timeout: 60_000 }, async () => {
	await request(set(["Fix it", "active"], ["Add tests", "pending"]));
	const [fresh] = await request(set(["Write docs", "active"]));
	assert.match(fresh!, /"revision":2,"done":0,"total":1/);
});

it("keeps done steps, and checks updates sent at once one by one", { timeout: 60_000 }, async () => {
	const [done, both] = await request(
		fauxToolCall("codemode", {
			code:
				'await tools.checklist__plan__update({ steps: [{ text: "Fix it", status: "done" }] }); ' +
				"try { await tools.checklist__plan__update({ steps: [] }); } catch (e) { return String(e); }",
		}),
		fauxToolCall("codemode", {
			code:
				'const fix = { text: "Fix it", status: "done" }; ' +
				'const send = (text) => tools.checklist__plan__update({ steps: [fix, { text, status: "pending" }] }); ' +
				'await Promise.allSettled([send("Add tests"), send("Docs")]); ' +
				"return await tools.checklist__plan__list({});",
		}),
	);
	assert.match(done!, /"Fix it" would disappear/);
	assert.match(both!, /"revision": ?2,/, "only one of the two got through");
});
