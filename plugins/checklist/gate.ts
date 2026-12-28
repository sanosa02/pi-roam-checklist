// The rule that makes the checklist used: work that runs on past a few tool calls is held back once, until there is a
// list. Once per request, so a session that can't keep one is never stuck.

import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { UPDATE_TOOL } from "./contract.ts";
import { beginsRequest } from "./request.ts";

/** How many tool calls a request gets before it counts as work of several steps. */
export const FREE_CALLS = 3;

export const ASK_FOR_LIST =
	`checklist: this is work of several steps and the person can't see where it stands. Call ${UPDATE_TOOL} with ` +
	"the steps (what is done, what you are doing, what is left), then make this call again.";

type Entry = Parameters<typeof inputAuthor>[0] & {
	readonly model?: readonly { readonly role: string; readonly content?: unknown }[];
};
type Page = { readonly items: readonly Entry[]; readonly next?: unknown };
type Block = {
	readonly type: string;
	readonly id?: string;
	readonly name?: string;
	readonly arguments?: unknown;
	readonly text?: string;
};

const blocks = (entry: Entry): readonly Block[] => {
	const content = entry.model?.[0]?.content;
	return Array.isArray(content) ? (content as Block[]) : [];
};

/**
 * Whether tool call `call` waits for a list. Read from the conversation's entries, newest first, back to the request
 * under way: a list set since then, or having asked once, lets everything through. A call made inside a script is not
 * in the entries and passes; so does a subagent's work.
 */
export async function needsList(
	call: { readonly id: string; readonly name: string },
	read: (cursor: never) => Promise<Page>,
): Promise<boolean> {
	if (call.name === UPDATE_TOOL) return false;
	let cursor: unknown;
	let calls = 0;
	let own = false;
	for (let page = 0; page < 20; page++) {
		const found = await read(cursor as never);
		for (const entry of found.items) {
			const author = inputAuthor(entry);
			// A helper's report is part of the work under way; the main agent's message means this is a subagent.
			if (author !== undefined && beginsRequest(entry))
				return own && calls > FREE_CALLS && author.kind !== "conversation";
			const role = entry.model?.[0]?.role;
			for (const block of blocks(entry)) {
				if (role === "toolResult" && block.text?.includes(ASK_FOR_LIST)) return false;
				if (role !== "assistant" || block.type !== "toolCall") continue;
				if (block.name === UPDATE_TOOL) return false;
				// A script that sets the list counts too.
				if (JSON.stringify(block.arguments ?? "").includes(UPDATE_TOOL)) return false;
				calls++;
				own ||= block.id === call.id;
			}
		}
		cursor = found.next;
		if (cursor === undefined) break;
	}
	return false;
}
