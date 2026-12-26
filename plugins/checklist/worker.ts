// The checklist kind on a session's worker: the agents' `update` tool, which sets the session's checklist.
import {
	type Ctx,
	checkValue,
	defineFacet,
	described,
	idOf,
	obj,
	type PiRoamPrincipal,
	ThingsList,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import {
	type PlanId,
	PlanKind,
	Steps,
	UPDATE_TOOL,
	type Updated,
	type UpdatedDetails,
	Updated as UpdatedSchema,
	type UpdatedSubject,
} from "./contract.ts";

const DESCRIPTION =
	"Checklists: a short todo list you keep current while you work, shown to the person in the conversation.";

const INSTRUCTIONS =
	`When a task takes several steps, call ${UPDATE_TOOL} with the whole list before you start on it: the steps in ` +
	"order, each `pending`, the one you begin on `active`, and any that are already `done`. Call it again each time a " +
	"step starts or finishes, not all at the end; every call replaces the whole list, so include every step still " +
	"pending and every step done. Drop a step that is no longer needed. Keep each step to a few words.";

/** The name a session's checklist gets when first made. */
const NAME = "Checklist";

export default defineFacet((_host, self) => {
	thingTools(self, PlanKind, {
		description: DESCRIPTION,
		instructions: INSTRUCTIONS,
		tools: ({ here }) => [update(here)],
	});
});

/** The agents' tool: sets the session's checklist of steps and where each one stands. */
function update(here: SessionObjects["here"]) {
	return defineTool({
		name: "update",
		description:
			"Sets the checklist shown in the conversation: the steps you plan to do and where each one stands. " +
			"Call it when you start work of several steps, and again as each step starts or finishes; every call " +
			"replaces the whole list. Answers `{ plan, revision, done, total }`.",
		parameters: obj({
			steps: described(Steps, "Every step of the checklist, in order: the ones still to do and the ones done."),
		}),
		structuredOutputSchema: UpdatedSchema,
		subject: (_args, outcome) => {
			const said =
				outcome === undefined || checkValue(UpdatedSchema, outcome.structuredOutput) !== undefined
					? undefined
					: (outcome.structuredOutput as Updated);
			if (said === undefined) return {};
			const subject: UpdatedSubject = {
				plan: said.plan,
				revision: said.revision,
				done: said.done,
				total: said.total,
			};
			return { ...subject };
		},
		execute: async ({ steps }, api, context) => {
			const set = await chord(async (ctx) => {
				const session = here.info.value.workspace;
				const found = await ownPlan(session, ctx);
				if (found === undefined) {
					const plan = await makeAsAgents(here, session, PlanKind, { name: NAME, input: { steps } }, ctx);
					const ref = await getThingWith(PlanKind, plan, "edit", ctx);
					return { plan, revision: ref.revision.value, steps: ref.steps.value };
				}
				const ref = await getThingWith(PlanKind, found, "edit", ctx);
				const { revision } = await ref.set({ steps }, ctx);
				return { plan: found, revision, steps: ref.steps.value };
			}, context);

			const details: UpdatedDetails = { plan: set.plan, revision: set.revision, steps: set.steps };
			const done = set.steps.filter((step) => step.status === "done").length;
			const out: Updated = { plan: set.plan, revision: set.revision, done, total: set.steps.length };
			await api.details(details, context);
			return { ...answered(out), details };
		},
	});
}

/** The newest checklist that lives in `session` itself, if it has one. */
async function ownPlan(session: WorkspaceId, ctx: Ctx<PiRoamPrincipal>): Promise<PlanId | undefined> {
	const { list } = await ctx.get(ThingsList, { workspace: session, kind: PlanKind.name, from: "" });
	const { rows } = await until(list, () => true, ctx);
	const row = rows.at(-1);
	return row === undefined ? undefined : idOf(PlanKind, row);
}
