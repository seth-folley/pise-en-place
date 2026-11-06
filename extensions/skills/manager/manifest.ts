import { lstat, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { commitPattern, skillNamePattern, type ManagedSkill, type ManagerPaths, type Manifest, type Snapshot } from "./types.ts";

export function managerPaths(): ManagerPaths {
	const skillsDirectory = process.env.AGENTS_SKILLS_DIR ?? join(homedir(), ".agents", "skills");
	const intervalSeconds = Number(process.env.SKILLS_UPDATE_INTERVAL_SECONDS ?? "86400");
	if (!Number.isFinite(intervalSeconds) || intervalSeconds < 0) throw new Error("Invalid SKILLS_UPDATE_INTERVAL_SECONDS");
	return {
		skillsDirectory,
		manifestPath: process.env.AGENTS_SKILLS_MANIFEST ?? join(skillsDirectory, "manifest.json"),
		diffDirectory: process.env.AGENTS_SKILLS_DIFF_DIR ?? join(skillsDirectory, ".post-process-diffs"),
		intervalSeconds,
	};
}

export function relativePath(value: unknown, field: string, allowGlob = false): asserts value is string {
	if (typeof value !== "string" || !value || isAbsolute(value) || value.includes("\\") || /[\x00-\x1f]/.test(value) || value.split("/").includes("..") || (!allowGlob && /[*?\[\]{}]/.test(value))) {
		throw new Error(`Unsafe ${field}: ${String(value)}`);
	}
}

export function validateSkill(skill: ManagedSkill): void {
	if (!skill || typeof skill !== "object" || typeof skill.name !== "string" || skill.name.length > 64 || !skillNamePattern.test(skill.name)) throw new Error("Invalid skill name");
	if (typeof skill.source !== "string" || !skill.source.trim() || /[\x00-\x1f]/.test(skill.source) || skill.source.startsWith("-")) throw new Error(`Invalid source for ${skill.name}`);
	if (typeof skill.ref !== "string" || !skill.ref || skill.ref.startsWith("-") || /[\x00-\x20]/.test(skill.ref)) throw new Error(`Missing or unsafe ref for ${skill.name}; pin a revision before syncing`);
	if (skill.approvedCommit !== undefined && (typeof skill.approvedCommit !== "string" || !commitPattern.test(skill.approvedCommit))) throw new Error(`Invalid approvedCommit for ${skill.name}`);
	relativePath(skill.skillPath ?? ".", "skillPath");
	if (skill.enabled !== undefined && typeof skill.enabled !== "boolean") throw new Error(`Invalid enabled for ${skill.name}`);
	if (skill.tracking !== undefined) {
		if (skill.approvedCommit !== undefined) throw new Error(`Tracked skill ${skill.name} must use ref as its only approved pin`);
		if (!skill.tracking || !["branch", "release"].includes(skill.tracking.kind)) throw new Error(`Invalid tracking policy for ${skill.name}`);
		if (!commitPattern.test(skill.ref)) throw new Error(`Tracked skill ${skill.name} requires a full approved commit SHA`);
		if (skill.tracking.kind === "branch" && (typeof skill.tracking.branch !== "string" || !skill.tracking.branch || /[\s~^:?*\[\\\x00-\x1f]/.test(skill.tracking.branch) || skill.tracking.branch.startsWith("-") || skill.tracking.branch.includes(".."))) throw new Error(`Invalid tracking branch for ${skill.name}`);
		if (skill.tracking.kind === "release" && (!skill.release || !Number.isInteger(skill.release.id) || typeof skill.release.tag !== "string" || !skill.release.tag)) throw new Error(`Missing approved release for ${skill.name}`);
	}
	if (skill.excludePaths !== undefined && !Array.isArray(skill.excludePaths)) throw new Error("excludePaths must be an array");
	for (const value of skill.excludePaths ?? []) relativePath(value, "excludePaths", true);
	if (skill.postProcess !== undefined && (!skill.postProcess || typeof skill.postProcess !== "object" || Array.isArray(skill.postProcess))) throw new Error("Invalid postProcess");
	for (const key of ["removePaths", "textReplacements", "deleteMatchingLines"] as const) {
		const values = skill.postProcess?.[key];
		if (values !== undefined && !Array.isArray(values)) throw new Error(`postProcess.${key} must be an array`);
	}
	for (const value of skill.postProcess?.removePaths ?? []) relativePath(value, "removePaths");
	for (const rule of skill.postProcess?.textReplacements ?? []) {
		relativePath(rule.path, "textReplacements.path", true);
		if (typeof rule.find !== "string" || (rule.replace !== undefined && typeof rule.replace !== "string")) throw new Error("Invalid text replacement");
	}
	for (const rule of skill.postProcess?.deleteMatchingLines ?? []) {
		relativePath(rule.path, "deleteMatchingLines.path", true);
		compilePattern(rule.pattern);
	}
}

// Preserve the existing Python manifest's common leading (?i) convention.
export function compilePattern(pattern: string): RegExp {
	if (typeof pattern !== "string") throw new Error("Invalid deletion pattern");
	return new RegExp(pattern.replace(/^\(\?i\)/, ""), pattern.startsWith("(?i)") ? "i" : "");
}

export async function readSnapshot(manifestPath: string): Promise<Snapshot> {
	let raw: string;
	try {
		if ((await lstat(manifestPath)).isSymbolicLink()) throw new Error("Skills manifest must not be a symlink");
		raw = await readFile(manifestPath, "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return { manifest: { skills: [] }, raw: null };
		throw error;
	}
	const manifest = JSON.parse(raw) as Manifest;
	if (!manifest || typeof manifest !== "object" || !Array.isArray(manifest.skills)) throw new Error("Skills manifest must contain a skills array");
	const names = new Set<string>();
	for (const skill of manifest.skills) {
		// Disabled entries remain round-trippable, even when their source is unavailable.
		if (skill?.enabled !== false) validateSkill(skill);
		if (typeof skill?.name !== "string" || names.has(skill.name)) throw new Error("Missing or duplicate skill name in manifest");
		names.add(skill.name);
	}
	return { manifest, raw };
}
