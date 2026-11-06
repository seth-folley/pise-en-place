/* Package-owned guided skill installation, immutable pins, and approval-based updates. */
import { realpath } from "node:fs/promises";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { contextFilterChangedEvent, disableProjectSkill, getDisabledProjectSkills } from "../../src/shared/context-filter-config.ts";
import { getProjectSkillPathCompletions, resolveProjectSkill } from "../../src/shared/project-skill.ts";
import { skillBlockingSessionChangedEvent } from "../../src/shared/skill-blocking-session.ts";
import { managerPaths, readSnapshot } from "./manager/manifest.ts";
import { clean } from "./manager/source.ts";
import { checkUpdates } from "./manager/updates.ts";
import { addSkills, formatCheck, interactiveUpdate, syncSkills } from "./manager/workflows.ts";

const messageType = "agent-skills-output";
const skillBlockingWidgetId = "skill-blocking";

export default function (pi: ExtensionAPI) {
    pi.registerMessageRenderer(messageType, (message: any, _options: any, theme: any) => {
        const content = String(message.content ?? "");
        const rendered = content.split("\n").map((line, index) => {
            if (index === 0) return theme.fg("accent", theme.bold(line));
            if (/^(Diff:|Release:|Post-processing diff:)/.test(line)) return theme.fg("accent", line);
            if (/^(Warning:|Check failed:)/.test(line)) return theme.fg("warning", line);
            if (line.includes(" → ")) return theme.fg("warning", line);
            return theme.fg("text", line);
        }).join("\n");
        return new Text(rendered, 0, 0);
    });

    function showOutput(title: string, output: string) {
        pi.sendMessage({ customType: messageType, content: `${title}\n\n${clean(output || "No output.")}`, display: true });
    }

    async function listDisabledSkills(cwd: string) {
        const paths = managerPaths();
        const lines = ["Globally disabled managed skills", `Manifest: ${paths.manifestPath}`];
        try {
            const { manifest } = await readSnapshot(paths.manifestPath);
            const disabled = manifest.skills.filter((skill) => skill.enabled === false).map((skill) => skill.name).sort();
            lines.push(...(disabled.length ? disabled.map((name) => `- ${name}`) : ["- (none)"]));
        } catch (error) { lines.push(`- Unable to read manifest: ${(error as Error).message}`); }
        const project = getDisabledProjectSkills(cwd);
        lines.push("", "Current project disabled skills", `Project: ${project.projectId ?? "unknown"}`);
        if (!project.enabled) lines.push(`- (none active: ${project.reason ?? "project filter inactive"})`);
        else lines.push(...(project.skills.length ? project.skills.map((name) => `- ${name}`) : ["- (none)"]));
        return lines.join("\n");
    }

    // Read-only checks once per session start, never on reload. No global scripts run.
    pi.on("session_start", async (event, ctx) => {
        ctx.ui.setWidget(skillBlockingWidgetId, undefined);
        if (event.reason === "reload") return;
        try {
            const check = await checkUpdates(managerPaths().manifestPath);
            if (check.updates.length) {
                if (ctx.hasUI) ctx.ui.notify(`Skill updates available: ${check.updates.length}. Run /skillz interactive.`, "info");
                showOutput("Skill updates available", `${formatCheck(check)}\n\nRun /skillz interactive to review and approve updates.`);
            } else if (check.failures.length && ctx.hasUI) {
                ctx.ui.notify("Some skill update checks failed. Run /skillz check for details.", "warning");
            }
        } catch (error) {
            if (ctx.hasUI) ctx.ui.notify(`Skill update check failed: ${clean((error as Error).message)}`, "warning");
        }
    });

    pi.registerCommand("skillz", {
        description: "Manage global skills with add, check, interactive, update, disable, or session subcommands",
        getArgumentCompletions: (prefix) => {
            const argumentsList = ["add", "add --help", "update", "update --respect-interval", "update --help", "check", "check --help", "interactive", "interactive --help", "disable", "disable --list", "disable --help", "session --disable", "session --enable", "session --help", "--help", "-h"];
            const items = [
                ...argumentsList.filter((argument) => argument.startsWith(prefix)).map((argument) => ({ value: argument, label: argument })),
                ...getProjectSkillPathCompletions(pi.getCommands(), process.cwd(), prefix),
            ];
            return items.length ? items : null;
        },
        handler: async (args, ctx) => {
            const [subcommand, ...options] = args.trim().split(/\s+/).filter(Boolean);
            const usage = ["Usage:", "  /skillz add <repository-url>", "  /skillz check", "  /skillz interactive", "  /skillz update [--respect-interval]", "  /skillz disable <skill_path>", "  /skillz disable --list", "  /skillz session --disable", "  /skillz session --enable", "  /skillz --help"].join("\n");
            const help: Record<string, string> = {
                add: "Usage: /skillz add <repository-url>\n\nDiscover and choose skills from an HTTPS Git repository. Choose stable release tracking (recommended when available) or default-branch tracking, then approve an immutable commit and global installation. Requires the interactive TUI. No setup scripts or plugin hooks are executed.",
                update: "Usage: /skillz update [--respect-interval]\n\nSync already-approved pins without advancing them. --respect-interval honors the configured sync interval. Use interactive to approve upstream updates.",
                check: "Usage: /skillz check\n\nCheck tracked releases, branches, and legacy version tags without installing anything.",
                interactive: "Usage: /skillz interactive\n\nSelect updates, review release notes/commits and changed files, then approve exact revisions for installation. Requires the interactive TUI.",
                disable: "Usage:\n  /skillz disable <skill_path>\n  /skillz disable --list\n\nHide a project-local skill from the model in this project, or list globally and project-specifically disabled skills. Paths may be a skill directory or SKILL.md.",
                session: "Usage:\n  /skillz session --disable\n  /skillz session --enable\n\nDisable or re-enable all disabled-skill blocking for this in-memory session. The override resets on reload or session replacement and does not change settings.",
            };
            if (!subcommand || (["--help", "-h"].includes(subcommand) && !options.length)) { showOutput("Skill management", usage); return; }
            if (options.length === 1 && ["--help", "-h"].includes(options[0]) && help[subcommand]) { showOutput("Skill management", help[subcommand]); return; }
            try {
                if (subcommand === "add" && options.length === 1) {
                    const globalNames = pi.getCommands().filter((command) => command.source === "skill" && command.sourceInfo.scope === "user").map((command) => command.name.replace(/^skill:/, ""));
                    showOutput("Add global skills", await addSkills(ctx, options[0], managerPaths(), globalNames));
                    return;
                }
                if (subcommand === "check" && !options.length) { showOutput("Skill update check", formatCheck(await checkUpdates(managerPaths().manifestPath))); return; }
                if (subcommand === "interactive" && !options.length) { showOutput("Interactive skill update", await interactiveUpdate(ctx, managerPaths(), undefined, (review) => {
                        if (!ctx.isIdle()) throw new Error("The agent is running; wait for it to finish, then review updates again");
                        showOutput("Review skill updates", review);
                    })); return; }
                if (subcommand === "update" && (!options.length || (options.length === 1 && options[0] === "--respect-interval"))) { showOutput("Skill sync", await syncSkills(managerPaths(), options.length > 0)); return; }
                if (subcommand === "disable" && options.length === 1 && options[0] === "--list") { showOutput("Disabled skills", await listDisabledSkills(ctx.cwd)); return; }
                if (subcommand === "session" && options.length === 1 && ["--disable", "--enable"].includes(options[0])) {
                    const disabled = options[0] === "--disable";
                    pi.events.emit(skillBlockingSessionChangedEvent, { sessionManager: ctx.sessionManager, disabled });
                    ctx.ui.setWidget(skillBlockingWidgetId, disabled ? ["skillz: blocking off"] : undefined, { placement: "aboveEditor" });
                    showOutput("Session skill blocking", disabled ? "Disabled for this session. Project-disabled skills are available until reload or session replacement." : "Enabled for this session. Project-disabled skills are blocked again.");
                    return;
                }
                if (subcommand === "disable") {
                    const skillPath = args.trim().slice("disable".length).trim();
                    if (!skillPath) { showOutput("Skill management", help.disable); return; }
                    const skill = await resolveProjectSkill(skillPath, ctx.cwd);
                    const loadedPaths = await Promise.all((ctx.getSystemPromptOptions().skills ?? []).map(async (loadedSkill) => {
                        try { return await realpath(loadedSkill.filePath); } catch { return loadedSkill.filePath; }
                    }));
                    if (!loadedPaths.includes(skill.entryPath)) throw new Error(`Project skill is not currently discovered by Pi: ${skill.entryPath}`);
                    const result = disableProjectSkill(skill.projectId, skill.name, ctx.cwd);
                    pi.events.emit(contextFilterChangedEvent, ctx.cwd);
                    showOutput("Project skill disabled", `${result.alreadyDisabled ? "Already disabled" : "Disabled"}: ${skill.name}\nProject: ${skill.projectId}\nPath: ${skill.entryPath}\n\nThe skill is hidden from model context for this project. Pi may still discover it and expose /skill:${skill.name}.`);
                    return;
                }
                showOutput("Skill management", subcommand === "add" ? help.add : usage);
            } catch (error) { showOutput(subcommand === "disable" ? "Skill disable failed" : "Skill management failed", (error as Error).message); }
        },
    });
}
