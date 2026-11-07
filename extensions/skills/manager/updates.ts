import { requireSkillEntry } from "./discovery.ts";
import { readSnapshot } from "./manifest.ts";
import { clean, git, githubJSON, githubRepository, latestRelease, resolveRemote, withRepository, type FetchJSON } from "./source.ts";
import { commitPattern, versionPattern, type Candidate, type CheckResult, type ManagedSkill, type Review } from "./types.ts";

const versionCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
export const installedCommit = (skill: ManagedSkill) => skill.approvedCommit ?? skill.ref;
export const pinLabel = (skill: ManagedSkill) => `${skill.release?.tag ?? (skill.tracking?.kind === "branch" ? skill.tracking.branch : skill.ref)}${skill.tracking || skill.approvedCommit ? ` (${installedCommit(skill).slice(0, 12)})` : ""}`;

export async function checkUpdates(manifestPath: string, request: FetchJSON = githubJSON): Promise<CheckResult> {
	const snapshot = await readSnapshot(manifestPath);
	const result: CheckResult = { snapshot, updates: [], failures: [], skipped: [] };
	// Cache per source within a check; multiple skills from one repo see one candidate.
	const cache = new Map<string, Promise<unknown>>();
	function once<T>(key: string, work: () => Promise<T>): Promise<T> {
		if (!cache.has(key)) cache.set(key, work());
		return cache.get(key)! as Promise<T>;
	}
	for (const skill of snapshot.manifest.skills) {
		if (skill.enabled === false) { result.skipped.push(`${skill.name}: disabled`); continue; }
		try {
			let next: ManagedSkill;
			const warnings: string[] = [];
			if (skill.tracking?.kind === "branch") {
				const branch = skill.tracking.branch;
				const ref = await once(`${skill.source}:branch:${branch}`, () => resolveRemote(skill.source, `refs/heads/${branch}`));
				if (ref === skill.ref) continue;
				next = { ...skill, ref };
			} else if (skill.tracking?.kind === "release") {
				const release = await once(`${skill.source}:release`, () => latestRelease(skill.source, request));
				if (!release) throw new Error("No stable release is currently available; the approved pin was retained");
				const ref = await once(`${skill.source}:tag:${release.tag}`, () => resolveRemote(skill.source, `refs/tags/${release.tag}`));
				if (skill.release?.tag === release.tag && ref !== skill.ref) warnings.push("The approved release tag moved to a different commit.");
				if (ref === skill.ref && skill.release?.id === release.id && skill.release?.tag === release.tag) continue;
				next = { ...skill, ref, release };
			} else if (versionPattern.test(skill.ref)) {
				const tags = await once(`${skill.source}:tags`, async () => (await git(["ls-remote", "--tags", "--refs", skill.source])).toString().split("\n")
					.map((line) => line.trim().split(/\s+/)[1]?.replace("refs/tags/", ""))
					.filter((tag): tag is string => Boolean(tag && versionPattern.test(tag))).sort(versionCompare));
				const latest = tags.at(-1);
				if (!latest) throw new Error("No version tags found");
				const tag = versionCompare(latest, skill.ref) > 0 ? latest : skill.ref;
				const approvedCommit = await resolveRemote(skill.source, `refs/tags/${tag}`);
				if (tag === skill.ref && approvedCommit === skill.approvedCommit) continue;
				if (!skill.approvedCommit) warnings.push("Legacy tag has no recorded installed commit. This initial pin requires approval and may differ from previously installed files.");
				else if (tag === skill.ref) warnings.push("The approved legacy tag moved to a different commit.");
				next = { ...skill, ref: tag, approvedCommit };
			} else {
				result.skipped.push(`${skill.name}: ${commitPattern.test(skill.ref) ? "fixed commit (no tracking policy)" : "legacy non-version ref (not automatically tracked)"}`);
				continue;
			}
			const repository = githubRepository(skill.source);
			result.updates.push({
				skill, next, warnings,
				label: `${pinLabel(skill)} → ${pinLabel(next)}`,
				...(repository ? { diffURL: `https://github.com/${repository}/compare/${encodeURIComponent(installedCommit(skill))}...${installedCommit(next)}` } : {}),
			});
		} catch (error) { result.failures.push(`${skill.name}: ${clean((error as Error).message)}`); }
	}
	return result;
}

export async function reviewCandidate(candidate: Candidate): Promise<Review> {
	return withRepository(candidate.next.source, installedCommit(candidate.next), async (repository) => {
		requireSkillEntry(await repository.entries(), candidate.next);
		const warnings = [...candidate.warnings];
		const currentRef = commitPattern.test(installedCommit(candidate.skill)) ? installedCommit(candidate.skill) : `refs/tags/${candidate.skill.ref}`;
		let current: string;
		try {
			await git(["fetch", "--quiet", "--depth=1", "--no-tags", "--no-recurse-submodules", "--", candidate.skill.source, currentRef], repository.directory, 60_000);
			current = (await repository.text(["rev-parse", "FETCH_HEAD^{commit}"])).trim();
		} catch {
			return { commits: "Previous revision is unavailable; inspect the comparison/source before approving.", files: "Changed-file comparison unavailable.", warnings: [...warnings, "Cannot verify ancestry or compare with the previously approved revision."] };
		}
		try {
			const base = (await repository.text(["merge-base", current, repository.commit])).trim();
			if (base !== current) warnings.push("Upstream history diverged or moved backwards; this is not a fast-forward update.");
		} catch { warnings.push("Ancestry could not be verified within the 100-commit review window (history may have diverged)."); }
		return {
			commits: clean(await repository.text(["log", "--max-count=30", "--format=%h %s", `${current}..${repository.commit}`, "--"])).slice(0, 8_000) || "No new commits (release metadata may have changed).",
			files: clean(await repository.text(["diff", "--no-ext-diff", "--no-textconv", "--stat", current, repository.commit, "--", candidate.next.skillPath ?? "."])).slice(0, 12_000) || "No changes within this skill directory.", warnings,
		};
	}, 100);
}
