import { getAgentDir, loadSkills } from "@earendil-works/pi-coding-agent";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expandHome } from "./project-detection.ts";

type PrivateProjectConfig = {
	additional_guidance?: unknown;
	additional_skills?: unknown;
};

/** Read only the selected project's private configuration. Fields validate independently. */
export function loadPrivateProjectConfig(projectId: string | undefined, agentDir = getAgentDir()): { config?: PrivateProjectConfig; error?: string } {
	if (!projectId) return {};
	const configPath = path.join(agentDir, "projects.json");
	try {
		if (!existsSync(configPath)) return {};
		const parsed = JSON.parse(readFileSync(configPath, "utf8"));
		if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
			return { error: "projects.json must be a top-level object" };
		}
		if (!Object.hasOwn(parsed, projectId)) return {};
		const config = parsed[projectId];
		if (config === null || typeof config !== "object" || Array.isArray(config)) {
			return { error: `entry for ${projectId} must be an object` };
		}
		return { config };
	} catch (error) {
		return { error: `failed to read projects.json: ${error instanceof Error ? error.message : String(error)}` };
	}
}

export type AdditionalSkillsState = {
	paths: string[];
	errors: string[];
};

/** Relative skill paths resolve from the private config's directory, never the worktree. */
export function resolveAdditionalSkills(projectId: string | undefined, agentDir = getAgentDir()): AdditionalSkillsState {
	const { config, error } = loadPrivateProjectConfig(projectId, agentDir);
	if (error) return { paths: [], errors: [error] };
	const entries = config?.additional_skills;
	if (entries === undefined) return { paths: [], errors: [] };
	if (!Array.isArray(entries)) return { paths: [], errors: [`additional_skills for ${projectId} must be an array of non-empty string paths`] };

	const paths: string[] = [], errors: string[] = [];
	for (const [index, entry] of entries.entries()) {
		if (typeof entry !== "string" || !entry.trim()) {
			errors.push(`additional_skills[${index}] for ${projectId} must be a non-empty string path`);
			continue;
		}
		const resolved = path.resolve(agentDir, expandHome(entry.trim()));
		if (!paths.includes(resolved)) paths.push(resolved);
	}
	return { paths, errors };
}

/** Reuse Pi's parser/discovery rules for diagnostics and access filtering. */
export function loadAdditionalSkills(state: AdditionalSkillsState, agentDir = getAgentDir()) {
	const result = loadSkills({ cwd: agentDir, agentDir, skillPaths: state.paths, includeDefaults: false });
	const errors = [...state.errors, ...result.diagnostics.map(diagnostic => `${diagnostic.path}: ${diagnostic.message}`)];
	if (state.paths.length && !result.skills.length && !result.diagnostics.length) errors.push("No skills found in additional_skills paths");
	return { skills: result.skills, errors };
}
