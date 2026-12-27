// The pinned line in a real browser, desktop and phone: the step under way by the message box, the list on a press.
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chrome>; CHECKLIST_SHOTS keeps pictures.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, uuidv7 } from "@earendil-works/pi-roam/v1";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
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
import { PlanKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

for (const [size, viewport] of [
	["desktop", DESKTOP],
	["phone", PHONE],
] as const)
	it(`keeps the list by the message box on a ${size}`, { skip: BROWSER_SKIP, timeout: 110_000 }, async (t) => {
		const page = await openPage(
			{ plugins: [ROOT, TEST_MODEL_PROVIDER], as: owner, viewport, allowWarnings: "a bare test Pi" },
			context,
		);
		t.after(() => page.close(context));
		const { browser, server, as } = page;
		const by = { kind: "person", person: as.person } as const;
		const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const provider = await testModelProvider(
			server,
			{
				workspace: pi,
				by: as,
				script: ["Working on it."],
			},
			context,
		);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		const session = await server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const made = await makeWorkspace(
				things,
				SessionWorkspace,
				{ workspace: pi, name: "Offline maps", input: { model }, by },
				ctx,
			);
			const control = await ctx.get(SessionControl, { session: sessionOf(made.workspace) });
			await control.send({ text: "Cache the tiles.", author: { ...by, name: "Utkarsh" }, requestId: uuidv7() }, ctx);
			const steps = [
				{ text: "Read the code", status: "done" as const },
				{ text: "Change it", status: "active" as const, activeForm: "Changing how tiles are cached" },
				{ text: "Test it", status: "pending" as const },
			];
			const input = { steps };
			await makeThing(things, PlanKind, { workspace: made.workspace, name: "Checklist", input, by }, ctx);
			return made.workspace;
		}, context);
		const shot = async (name: string) => {
			const out = process.env.CHECKLIST_SHOTS;
			if (out) await browser.screenshot(join(out, `${size}-${name}.png`));
		};
		await page.open(`/w/${pi}/${session}`);
		await browser.wait(`document.querySelector("[data-checklist-pinned]") !== null`);
		await browser.wait(`document.querySelector("[data-checklist-pinned]").textContent.includes("1 of 3")`);
		await shot("line");
		await browser.click("[data-checklist-pinned] button");
		await browser.wait(`document.querySelector("[data-checklist-pinned] ul") !== null`);
		await shot("open");
		assert.deepEqual(browser.errors, []);
	});
