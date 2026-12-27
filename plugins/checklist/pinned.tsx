// The checklist kept by the message box, where it stays in view however far a long run has scrolled: one line with the
// step under way and how far it got, the whole list on a press. Gone once every step is done.
import { idOf } from "@earendil-works/pi-roam/v1";
import { useMessages, useThing, useThings } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useState } from "react";
import styles from "./checklist.module.css";
import { Rows } from "./checklist-card.tsx";
import { type PlanId, PlanKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { stepLabel } from "./step-label.ts";

const READ = ["steps"] as const;

export function PinnedChecklist({ where }: ComposerButtonProps): ReactNode {
	const things = useThings(where.workspace, { kind: PlanKind, from: "here" });
	const row = things.kind === "ready" ? things.rows.at(-1) : undefined;
	const plan = row === undefined ? undefined : idOf(PlanKind, row);
	// Only in a session: its own list is the one the agent there keeps.
	if (where.session === undefined || plan === undefined) return null;
	return <Pinned plan={plan} where={where} />;
}

function Pinned({ plan, where }: { readonly plan: PlanId; readonly where: ComposerButtonProps["where"] }): ReactNode {
	const { t } = useMessages(messages);
	const hold = useThing(PlanKind, where.workspace, plan, READ);
	const [open, setOpen] = useState(false);
	if (hold.kind !== "ready") return null;
	const { steps } = hold.held.data;
	const done = steps.filter((step) => step.status === "done").length;
	if (done === steps.length) return null;
	const now = steps.find((step) => step.status === "active");
	const current = now ?? steps.find((step) => step.status === "pending");
	return (
		<div className={styles.pinned} data-checklist-pinned="">
			{open && <Rows steps={steps} />}
			<button aria-expanded={open} className={styles.now} onClick={() => setOpen(!open)} type="button">
				<span aria-hidden="true" className={styles.mark}>
					<span className={now === undefined ? styles.pending : styles.under} />
				</span>
				<span className={styles.nowText}>
					{open ? t("cardTitle") : current === undefined ? "" : stepLabel(current)}
				</span>
				<span className={styles.progress}>{t("doneOf", done, steps.length)}</span>
			</button>
		</div>
	);
}
