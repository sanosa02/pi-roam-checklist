// The checklist on the page: the kind's title and icon, its one view, the card of the agents' update tool, and its
// texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { composerPart, type ToolCard, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChecklistCard, ChecklistScreen } from "./checklist-card.tsx";
import { PlanKind, PlanView, UPDATE_TOOL } from "./contract.ts";
import { messages } from "./messages.ts";
import { PinnedChecklist } from "./pinned.tsx";
import { checklistPlugin } from "./plugin.ts";

/** The update tool's card: its step on the run's line, and its result — the checklist itself, drawn in place. */
const CARD: ToolCard = {
	describe: () => ({ kind: "edit", verb: messages.message("cardUpdated") }),
	running: () => ({ kind: "edit", verb: messages.message("cardUpdating") }),
	summary: (count, place) => ({ message: messages.message("cardUpdatedTimes", count, place), count }),
	result: ({ call }) => <ChecklistCard call={call} />,
};

export default defineFacet((_host, self) => {
	thingPage(self, PlanKind, {
		title: messages.message("kindTitle"),
		icon: TaskAltIcon,
		views: [
			{
				id: PlanView,
				title: messages.message("view"),
				area: "main",
				component: ChecklistScreen,
				read: ["steps", "revision"],
			},
		],
	});
	toolCard(self, UPDATE_TOOL, CARD);
	composerPart(self, { slot: "below", part: checklistPlugin.id("pinned"), component: PinnedChecklist });
	self.contribute(Translations, messages.translations);
});
