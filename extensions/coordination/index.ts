import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerTeamCommand } from "./commands.ts";
import { registerCoordinationRenderers } from "./rendering.ts";
import { CoordinationRuntime } from "./runtime.ts";
import { registerTeamTools } from "./tools.ts";

export default function coordination(pi: ExtensionAPI) {
    const runtime = new CoordinationRuntime(pi);

    pi.registerFlag("team-room", { description: "Automatically join this room at startup (requires --team-name; enables peer wakeups)", type: "string" });
    pi.registerFlag("team-name", { description: "Participant name for --team-room (new member, role worker)", type: "string" });

    registerCoordinationRenderers(pi);
    registerTeamTools(pi, runtime);
    registerTeamCommand(pi, runtime);

    pi.on("session_start", (event, context) => runtime.sessionStart(event, context));
    pi.on("session_shutdown", () => runtime.shutdown());
    pi.on("input", (event, context) => runtime.input(context, event.source, event.streamingBehavior));
    pi.on("before_agent_start", (event, context) => runtime.beforeAgentStart(context, event.messageType));
    pi.on("agent_start", (event, context) => runtime.agentStarted(context, context.signal));
    pi.on("agent_end", (event, context) => runtime.agentEnded(context, event.messages));
    pi.on("agent_settled", (event, context) => runtime.agentSettled(context, event.aborted));
    pi.on("ui_prompt_start", (_event, context) => runtime.promptStarted(context));
    pi.on("ui_prompt_end", (_event, context) => runtime.promptEnded(context));
}
