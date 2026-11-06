export type Tracking = { kind: "release" } | { kind: "branch"; branch: string };
export type Release = { id: number; tag: string; url: string; notes: string };
export type PostProcess = {
	removePaths?: string[];
	textReplacements?: Array<{ path: string; find: string; replace?: string }>;
	deleteMatchingLines?: Array<{ path: string; pattern: string }>;
};
export type ManagedSkill = {
	name: string;
	source: string;
	ref: string;
	approvedCommit?: string;
	skillPath?: string;
	enabled?: boolean;
	tracking?: Tracking;
	release?: Release;
	excludePaths?: string[];
	postProcess?: PostProcess;
	[key: string]: unknown;
};
export type Manifest = { skills: ManagedSkill[]; [key: string]: unknown };
export type Snapshot = { manifest: Manifest; raw: string | null };
export type ManagerPaths = { skillsDirectory: string; manifestPath: string; diffDirectory: string; intervalSeconds: number };
export type DiscoveredSkill = { name: string; description: string; skillPath: string; warnings: string[] };
export type Candidate = {
	skill: ManagedSkill;
	next: ManagedSkill;
	label: string;
	diffURL?: string;
	warnings: string[];
};
export type CheckResult = { snapshot: Snapshot; updates: Candidate[]; skipped: string[]; failures: string[] };
export type Review = { commits: string; files: string; warnings: string[] };
export type InstallItem = { skill: ManagedSkill; payload: string; postProcessDiff?: string };
export type InstallResult = { names: string[]; diffs: string[] };
export const commitPattern = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/;
export const versionPattern = /^v?\d+(?:\.\d+){1,3}(?:[-+][0-9A-Za-z.-]+)?$/;
export const skillNamePattern = /^(?!.*--)[a-z0-9]+(?:-[a-z0-9]+)*$/;
