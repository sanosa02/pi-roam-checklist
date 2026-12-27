// The checklist on the page: the inline card a call of the update tool draws in the conversation, and the checklist's
// own view. One checklist in the conversation is the full list — the newest update's — drawn live from the checklist
// itself; an update older than the newest draws nothing (its step on the run's line says it happened).
import { checkValue } from "@earendil-works/pi-roam/v1";
import { CheckIcon, type ThingViewProps, useMessages, useThing } from "@earendil-works/pi-roam/v1/web";
import { type ToolCall, WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import type { ReactNode } from "react";
import styles from "./checklist.module.css";
import { type PlanId, PlanKind, type Step, type Steps, UpdatedDetails, UpdatedSubject } from "./contract.ts";
import { messages } from "./messages.ts";
import { stepLabel } from "./step-label.ts";

/** What a call says about the checklist it set: its id, its revision, and the steps if the call kept them. */
type Set = {
	readonly plan: PlanId;
	readonly revision: number;
	readonly steps?: Steps;
};

/** A call's details (while it runs and in its result), else its subject (a settled script's call keeps only that). */
function setOf(call: ToolCall): Set | undefined {
	const { details, subject } = call;
	if (details !== undefined && checkValue(UpdatedDetails, details) === undefined) {
		const set = details as UpdatedDetails;
		return { plan: set.plan, revision: set.revision, steps: set.steps };
	}
	if (subject !== undefined && subject !== null && checkValue(UpdatedSubject, subject) === undefined) {
		const set = subject as UpdatedSubject;
		return { plan: set.plan, revision: set.revision };
	}
	return undefined;
}

/** The card of the update tool's call: the checklist as it stands after the call, if this call is its newest update. */
export function ChecklistCard({ call }: { readonly call: ToolCall }): ReactNode {
	const set = setOf(call);
	const hold = useThing(PlanKind, call.session, set?.plan, ["steps", "revision"]);
	if (set === undefined || hold.kind === "loading") return null;
	if (hold.kind === "ready") {
		const { steps, revision } = hold.held.data;
		// An older update of the checklist: only the newest one shows the list.
		return revision === set.revision ? <Checklist steps={steps} /> : null;
	}
	// The checklist is gone, or not readable any more: show what this call set, when it kept it.
	return set.steps === undefined ? null : <Checklist steps={set.steps} />;
}

/** The checklist's own view: its steps, as they stand. */
export function ChecklistScreen({ held }: ThingViewProps<typeof PlanKind, ["steps", "revision"]>): ReactNode {
	return (
		<div className={styles.screen}>
			<Checklist steps={held.data.steps} />
		</div>
	);
}

/** The checklist: a header with how far it got, and a row per step. */
function Checklist({ steps }: { readonly steps: readonly Step[] }): ReactNode {
	const { t } = useMessages(messages);
	if (steps.length === 0) return null;
	const done = steps.filter((step) => step.status === "done").length;
	return (
		<div className={styles.card} data-checklist-card="">
			<div className={styles.head}>
				<span className={styles.title}>{t("cardTitle")}</span>
				<span className={styles.progress}>{t("doneOf", done, steps.length)}</span>
			</div>
			<Rows steps={steps} />
		</div>
	);
}

/** A row per step. */
export function Rows({ steps }: { readonly steps: readonly Step[] }): ReactNode {
	return (
		<ul className={styles.steps}>
			{steps.map((step) => (
				<li className={styles.step} data-status={step.status} key={step.text}>
					<span aria-hidden="true" className={styles.mark}>
						{step.status === "done" ? (
							<CheckIcon size={12} />
						) : step.status === "active" ? (
							<WorkingMark working />
						) : (
							<span className={styles.pending} />
						)}
					</span>
					<span className={styles.text}>{stepLabel(step)}</span>
				</li>
			))}
		</ul>
	);
}
