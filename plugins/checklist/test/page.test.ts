// A whole session in a real browser, desktop and phone: a skipped step on the card, and a subagent that tries to write
// the list and can't. PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chrome>; CHECKLIST_SHOTS keeps pictures.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, uuidv7 } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	DESKTOP,
	ids,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** A script's answer that runs `code` (the test provider's spelling of a tool call). */
const run = (code: string) => `\u0001call codemode ${JSON.stringify({ code })}`;
const update = (steps: string) => `await tools.checklist__plan__update({ steps: [${steps}] });`;

// The session and its subagent each take these in turn, by how many answers their own conversation has.
const SCRIPT = [
	run(update('{ text: "Fix the login bug", status: "done" }, { text: "Add tests", status: "skipped" }')),
	run('return await tools.pi__subagents__tools__spawn({ name: "helper", task: "Help.", wait: true });'),
	// The revision the main agent reads is put on the card: 1 while the subagent wrote nothing.
	run(
		"const list = await tools.checklist__plan__list({}); " +
			update(
				'{ text: "Fix the login bug", status: "done" }, { text: "Add tests", status: "skipped" }, ' +
					'{ text: "Seen at revision " + list.revision, status: "active" }',
			),
	),
	"All done.",
];

for (const [size, viewport] of [
	["desktop", DESKTOP],
	["phone", PHONE],
] as const)
	it(
		`shows a skipped step, and keeps subagents off the list, on a ${size}`,
		{
			skip: BROWSER_SKIP,
			timeout: 110_000,
		},
		async (t) => {
			const page = await openPage(
				{ plugins: [ROOT, TEST_MODEL_PROVIDER], as: owner, viewport, allowWarnings: "a bare test Pi" },
				context,
			);
			t.after(() => page.close(context));
			const { browser, server, as } = page;
			const by = { kind: "person", person: as.person } as const;
			const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const provider = await testModelProvider(server, { workspace: pi, by: as, script: SCRIPT }, context);
			const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
			const session = await server.host.root(async (ctx) => {
				const things = await ctx.get(Things, {});
				const input = { model };
				const made = await makeWorkspace(
					things,
					SessionWorkspace,
					{ workspace: pi, name: "Login fix", input, by },
					ctx,
				);
				const control = await ctx.get(SessionControl, { session: sessionOf(made.workspace) });
				const author = { ...by, name: "Utkarsh" };
				await control.send({ text: "Fix the login bug.", author, requestId: uuidv7() }, ctx);
				return made.workspace;
			}, context);
			await page.open(`/w/${pi}/${session}`);
			const card = `document.querySelector("[data-checklist-card]")?.textContent ?? ""`;
			await browser.wait(`(${card}).includes("Seen at revision")`);
			await browser.wait(`document.body.textContent.includes("All done.")`);
			assert.match((await browser.evaluate(card)) as string, /1 of 2 done · 1 skipped.*Seen at revision 1$/);
			const out = process.env.CHECKLIST_SHOTS;
			if (out) {
				await new Promise((resolve) => setTimeout(resolve, 4000));
				await browser.screenshot(join(out, `${size}-card.png`));
			}
			assert.deepEqual(browser.errors, []);
		},
	);
