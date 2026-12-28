// The request under way: the newest input that is not a helper's report, read back from the conversation's entries. The
// gate and the update tool both ask it.
import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";

export type Entry = Parameters<typeof inputAuthor>[0];

/** Whether `entry` begins a request: a person's, or (for a subagent) the main agent's message. */
export function beginsRequest(entry: Entry): boolean {
	const author = inputAuthor(entry);
	return author !== undefined && author.kind !== "subagent";
}
