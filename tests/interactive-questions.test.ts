import { stripTerminalSequences, visibleWidth } from "@earendil-works/pi-tui";
import { describe, expect, it, vi } from "vitest";
import { askMultiSelectQuestion, askQuestionnaire, type InteractiveNotifyContext } from "../src/shared/interactive-questions.ts";

type QuestionComponent = {
    render(width: number): string[];
    handleInput(data: string): void;
};

function createUI() {
    let component: QuestionComponent;
    const tui = { requestRender: vi.fn(), terminal: { rows: 40, columns: 80 } };
    const theme = {
        fg: (_color: string, text: string) => `\x1b[36m${text}\x1b[39m`,
        bg: (_color: string, text: string) => `\x1b[44m${text}\x1b[49m`,
        bold: (text: string) => `\x1b[1m${text}\x1b[22m`,
    };
    const ctx: InteractiveNotifyContext = {
        hasUI: true,
        ui: {
            custom: <T>(factory: (...args: any[]) => any) => new Promise<T>((done) => {
                component = factory(tui, theme, undefined, done);
            }),
        },
    };
    return { ctx, get component() { return component!; } };
}

function expectHeading(lines: string[], heading: string) {
    // Wrapping can consume spaces at line breaks or split an unbroken token.
    const compact = (value: string) => value.replace(/\s/g, "");
    const paragraphs = lines.map(stripTerminalSequences).join("\n").split("\n\n");
    expect(paragraphs.some((paragraph) => compact(paragraph).includes(compact(heading)))).toBe(true);
}

const prompts = [
    "Which implementation should we use to keep the entire question readable in a narrow terminal?",
    "Should we use 界面 wrapping with emoji 🧑‍🍳 and combining characters cafe\u0301?\nKeep this second line readable too.",
    "Should we retain this very_long_unbroken_identifier_that_exceeds_the_available_terminal_width?",
];

describe("interactive question wrapping", () => {
    for (const layout of ["single", "tabbed", "other"] as const) {
        it.each(prompts)(`preserves the full ${layout} question across resizes: %s`, async (prompt) => {
            const ui = createUI();
            const title = layout === "tabbed"
                ? "Choose how these questions should behave when the terminal is narrow"
                : prompt;
            const result = layout === "single"
                ? askMultiSelectQuestion(ui.ctx, { title, options: [{ label: "Wrap", value: "wrap" }] })
                : askQuestionnaire(ui.ctx, {
                    title,
                    questions: [{ id: "q1", label: "Q1", question: prompt, allowOther: layout === "other", options: [{ label: "Wrap", value: "wrap" }] }],
                });

            for (const width of [100, 40, 24, 12, 100]) {
                const lines = ui.component.render(width);
                for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
                expectHeading(lines, title);
                expectHeading(lines, prompt);
            }

            ui.component.handleInput("\x1b");
            expect(await result).toEqual([]);
        });
    }

    it("keeps a short single-question title on one line", async () => {
        const ui = createUI();
        const result = askMultiSelectQuestion(ui.ctx, { title: "Pick one", multiple: false, options: [{ label: "A", value: "a" }] });
        expect(stripTerminalSequences(ui.component.render(80)[0])).toBe("Pick one");
        ui.component.handleInput("\r");
        expect(await result).toEqual(["a"]);
    });

    it("preserves multi-select defaults and toggling after wrapping", async () => {
        const ui = createUI();
        const result = askMultiSelectQuestion(ui.ctx, {
            title: prompts[0],
            options: [{ label: "A", value: "a", selected: true }, { label: "B", value: "b", selected: false }],
        });
        expect(stripTerminalSequences(ui.component.render(24).join("\n"))).toContain("Selected: yes");
        ui.component.handleInput(" ");
        ui.component.handleInput("\t");
        ui.component.handleInput(" ");
        ui.component.handleInput("\r");
        expect(await result).toEqual(["b"]);
    });

    it("preserves tab navigation and submission after wrapping", async () => {
        const ui = createUI();
        const result = askQuestionnaire(ui.ctx, {
            title: "Questions",
            questions: [
                { id: "q1", question: prompts[0], options: [{ label: "A", value: "a" }] },
                { id: "q2", question: prompts[1], options: [{ label: "B", value: "b" }] },
            ],
        });
        ui.component.render(24);
        ui.component.handleInput("\r");
        expectHeading(ui.component.render(24), prompts[1]);
        ui.component.handleInput("\r");
        expect(stripTerminalSequences(ui.component.render(24).join("\n"))).toContain("Review answers");
        ui.component.handleInput("\r");
        expect(await result).toEqual([{ id: "q1", selected: ["a"] }, { id: "q2", selected: ["b"] }]);
    });

    it("keeps the custom-answer editor usable at narrow widths", async () => {
        const ui = createUI();
        const result = askQuestionnaire(ui.ctx, {
            title: prompts[0],
            questions: [{ id: "q1", question: prompts[0], allowOther: true, options: [] }],
        });
        ui.component.handleInput("\r");
        ui.component.handleInput("Custom answer");
        for (const width of [12, 24]) {
            const lines = ui.component.render(width);
            for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
            expectHeading(lines, prompts[0]);
        }
        ui.component.handleInput("\r");
        ui.component.handleInput("\r");
        expect(await result).toEqual([{ id: "q1", selected: ["Custom answer"] }]);
    });
});
