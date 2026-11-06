import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askMultiSelectQuestion, type InteractiveNotifyContext, type InteractiveQuestionOption } from "../../../src/shared/interactive-questions.ts";
import { discover, stageSkill } from "./discovery.ts";
import { checkConflicts, commitInstall, intervalRemaining, markSynced } from "./install.ts";
import { readSnapshot } from "./manifest.ts";
import { clean, defaultBranch, githubJSON, latestRelease, repositoryURL, resolveRemote, withRepository, type FetchJSON } from "./source.ts";
import { checkUpdates, installedCommit, pinLabel, reviewCandidate } from "./updates.ts";
import { commitPattern, versionPattern, type Candidate, type CheckResult, type DiscoveredSkill, type InstallItem, type InstallResult, type ManagedSkill, type ManagerPaths, type Snapshot, type Tracking } from "./types.ts";

export type SetupContext = InteractiveNotifyContext & {
	mode?: string;
	ui: InteractiveNotifyContext["ui"] & { confirm(title: string, message: string): Promise<boolean> };
};
const requireTUI = (ctx: SetupContext) => {
	if (!ctx.hasUI || ctx.mode !== "tui") throw new Error("This command requires the interactive Pi TUI");
};
export const formatInstall = (result: InstallResult) => [
	result.names.length ? `Installed ${result.names.length} skill${result.names.length === 1 ? "" : "s"}: ${result.names.join(", ")}` : "No skills installed.",
	...result.diffs.map((file) => `Post-processing diff: ${file}`),
	...(result.names.length ? ["Run /reload to refresh skills."] : []),
].join("\n");

export function formatCheck(check: CheckResult): string {
	return [
		...check.updates.map((update) => `${update.skill.name}: ${update.label}${update.diffURL ? `\nDiff: ${update.diffURL}` : ""}${update.next.release ? `\nRelease: ${update.next.release.url}` : ""}${update.warnings.length ? `\nWarning: ${update.warnings.join(" ")}` : ""}`),
		...check.failures.map((failure) => `Check failed: ${failure}`),
		...check.skipped.map((skip) => `Skipped: ${skip}`),
		...(!check.updates.length && !check.failures.length ? ["No updates available for checked skills."] : []),
	].join("\n\n");
}

export async function addSkills(ctx: SetupContext, input: string, paths: ManagerPaths, loadedNames: string[] = [], request: FetchJSON = githubJSON): Promise<string> {
	requireTUI(ctx);
	const source = repositoryURL(input);
	const snapshot = await readSnapshot(paths.manifestPath);
	const [branch, release] = await Promise.all([defaultBranch(source), latestRelease(source, request)]);
	const policies: Array<{ label: string; value: Tracking; description: string }> = [];
	if (release) policies.push({ label: `Releases — recommended (${release.tag})`, value: { kind: "release" }, description: "Watch published stable releases. Installs stay on the approved commit until you accept an update." });
	policies.push({ label: `Branch — ${branch}${release ? "" : " (recommended; no stable releases)"}`, value: { kind: "branch", branch }, description: "Watch new commits on the default branch. Nothing updates without approval." });
	const [tracking] = await askMultiSelectQuestion(ctx, { title: "How should this source be tracked?", multiple: false, options: policies.map<InteractiveQuestionOption<Tracking>>((option) => ({ ...option, renderDetails: (item, { wrap }) => [...wrap(item.label), "", ...wrap(item.description ?? "")] })) });
	if (!tracking) return "Skill setup cancelled. Nothing installed.";
	const ref = await resolveRemote(source, tracking.kind === "release" ? `refs/tags/${release!.tag}` : `refs/heads/${tracking.branch}`);
	return withRepository(source, ref, async (repository) => {
		const discovery = await discover(repository);
		if (!discovery.skills.length) return ["No valid skills found in the selected revision.", ...discovery.warnings].join("\n");
		const selected = await askMultiSelectQuestion(ctx, {
			title: "Choose skills to install globally",
			options: discovery.skills.map<InteractiveQuestionOption<DiscoveredSkill>>((skill) => ({
				label: skill.name, value: skill, selected: false,
				renderDetails: (_item, { wrap }) => [skill.name, ...wrap(skill.description), "", ...wrap(`Source path: ${skill.skillPath}`), ...skill.warnings.flatMap((warning) => wrap(`Warning: ${warning}`))],
			})),
		});
		if (!selected.length) return "No skills selected. Nothing installed.";
		await checkConflicts(paths, snapshot, selected);
		for (const skill of selected) if (loadedNames.some((name) => name.toLowerCase() === skill.name.toLowerCase())) throw new Error(`A global skill named ${skill.name} is already loaded; nothing was overwritten`);
		const staging = await mkdtemp(join(tmpdir(), "skillz-add-"));
		try {
			const items: InstallItem[] = [];
			for (const skill of selected) items.push(await stageSkill(repository, {
				name: skill.name, source, skillPath: skill.skillPath, ref, tracking, enabled: true,
				...(tracking.kind === "release" ? { release } : {}),
			}, staging));
			const preview = [
				`Source: ${source}`, `Pin: ${pinLabel(items[0].skill)}`, `Commit: ${ref}`,
				...items.map(({ skill }) => `${skill.name}: ${skill.skillPath} → ${join(paths.skillsDirectory, skill.name)}`),
				...discovery.warnings, ...selected.flatMap((skill) => skill.warnings),
				"", "Skill instructions and bundled resources will be copied. Hooks/setup scripts are not executed. Review unfamiliar skill instructions before using them.",
			].join("\n");
			if (!await ctx.ui.confirm("Install selected skills?", preview)) return "Skill setup cancelled. Nothing installed.";
			return formatInstall(await commitInstall(paths, snapshot, items, true));
		} finally { await rm(staging, { recursive: true, force: true }); }
	});
}

async function stageBatch(skills: ManagedSkill[], paths: ManagerPaths, snapshot: Snapshot): Promise<string> {
	const staging = await mkdtemp(join(tmpdir(), "skillz-update-"));
	try {
		const items: InstallItem[] = [];
		for (const skill of skills) {
			let ref = installedCommit(skill);
			if (!commitPattern.test(ref)) throw new Error(versionPattern.test(skill.ref)
				? `Legacy tag ${skill.name}@${skill.ref} has no recorded approved commit. Run /skillz interactive to review and approve its initial immutable pin.`
				: `Legacy moving ref for ${skill.name} cannot be synced safely; configure an immutable pin first`);
			items.push(await withRepository(skill.source, ref, (repository) => stageSkill(repository, skill.tracking ? skill : { ...skill, approvedCommit: ref }, staging)));
		}
		return formatInstall(await commitInstall(paths, snapshot, items, false));
	} finally { await rm(staging, { recursive: true, force: true }); }
}

export async function syncSkills(paths: ManagerPaths, respectInterval: boolean): Promise<string> {
	if (respectInterval) {
		const remaining = await intervalRemaining(paths);
		if (remaining) return `Skipping skill sync; next sync in ${remaining}s.`;
	}
	const snapshot = await readSnapshot(paths.manifestPath);
	const skills = snapshot.manifest.skills.filter((skill) => skill.enabled !== false);
	if (!skills.length) return "No enabled managed skills to sync.";
	const output = await stageBatch(skills, paths, snapshot);
	try { await markSynced(paths); } catch { return `${output}\nWarning: unable to record the sync interval.`; }
	return output;
}

export async function interactiveUpdate(ctx: SetupContext, paths: ManagerPaths, request: FetchJSON = githubJSON, showReview?: (review: string) => void): Promise<string> {
	requireTUI(ctx);
	const check = await checkUpdates(paths.manifestPath, request);
	if (!check.updates.length) return formatCheck(check);
	// Failures in one source do not hide successful candidates from other sources.
	const accepted = await askMultiSelectQuestion<Candidate>(ctx, {
		title: "Choose skill updates to review",
		options: check.updates.map((candidate) => ({ label: candidate.skill.name, value: candidate, selected: false,
			renderDetails: (_item, { wrap }) => [candidate.skill.name, ...wrap(candidate.label), ...wrap(candidate.diffURL ?? ""), ...candidate.warnings.flatMap((warning) => wrap(`Warning: ${warning}`))],
		})),
	});
	if (!accepted.length) return `No updates selected.\n\n${formatCheck(check)}`;
	const reviews: string[] = [];
	for (const candidate of accepted) {
		const review = await reviewCandidate(candidate);
		reviews.push([
			`${candidate.skill.name}: ${candidate.label}`, `Approved candidate commit: ${installedCommit(candidate.next)}`,
			...review.warnings.map((warning) => `Warning: ${warning}`),
			candidate.diffURL ?? "", candidate.next.release?.notes ?? "", "Commits (up to 30):", review.commits, "Changed files:", review.files,
		].filter(Boolean).join("\n"));
	}
	const reviewText = reviews.join("\n\n");
	showReview?.(reviewText);
	const confirmation = showReview
		? `${accepted.map((candidate) => `${candidate.skill.name}: ${candidate.label}\nCommit: ${installedCommit(candidate.next)}`).join("\n\n")}\n\nReview details are in the transcript above. Install these exact revisions?`
		: reviewText;
	if (!await ctx.ui.confirm("Approve and install these exact updates?", confirmation)) return "Updates cancelled. Installed pins unchanged.";
	const output = await stageBatch(accepted.map((candidate) => candidate.next), paths, check.snapshot);
	return [output, ...check.failures.map((failure) => `Check failed: ${clean(failure)}`)].join("\n");
}
