import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const names = ["explainer", "decision-brief", "system-walkthrough"] as const;
const skillUrl = new URL("../skills/html-docs/", import.meta.url);
const skill = readFileSync(new URL("SKILL.md", skillUrl), "utf8");
const templates = names.map((name) => ({
	name,
	html: readFileSync(new URL(`assets/${name}.html`, skillUrl), "utf8"),
}));

function stylesheet(html: string): string {
	const match = html.match(/<style>([\s\S]*?)<\/style>/);
	expect(match, "embedded stylesheet").not.toBeNull();
	return match![1]!;
}

function luminance(hex: string): number {
	const [r, g, b] = hex.slice(1).match(/../g)!.map((value) => {
		const channel = parseInt(value, 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe("HTML docs skill and standalone starters (source checks, not rendering proof)", () => {
	it("has portable metadata and discoverable, documented starter paths", () => {
		const frontmatter = skill.match(/^---\n([\s\S]*?)\n---\n/);
		expect(frontmatter).not.toBeNull();
		const metadata = parse(frontmatter![1]!);
		expect(metadata.name).toBe("html-docs");
		expect(metadata.description).toEqual(expect.any(String));
		expect(metadata.description.length).toBeGreaterThan(0);
		expect(metadata.description.length).toBeLessThanOrEqual(1024);
		const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
		expect(pkg.pi.skills).toContain("./skills");
		expect(pkg.files).toContain("skills");
		for (const name of names) expect(skill).toContain(`assets/${name}.html`);
	});

	it.each(templates)("$name has document structure and no rendering dependencies", ({ html }) => {
		expect(html).toMatch(/^<!doctype html>/i);
		expect(html).toContain('<html lang="en">');
		expect(html).toContain('<meta charset="utf-8">');
		expect(html).toContain('name="viewport"');
		expect(html).toMatch(/<title>[^<]+<\/title>/);
		expect(html.match(/<h1\b/g)).toHaveLength(1);
		expect(html.match(/<main\b/g)).toHaveLength(1);
		expect(html).not.toMatch(/<(?:script|link|img|iframe|object|embed)\b|\son\w+\s*=|(?:src|href)="(?:https?:|\/\/|javascript:)/i);
		const css = stylesheet(html);
		expect(css).not.toMatch(/@import|@font-face/i);
		for (const match of css.matchAll(/url\(\s*["']?([^\s)"']+)/g)) expect(match[1]).toMatch(/^#/);
		expect(css).toContain("@media print");
		expect(css).toContain("color-scheme: light");
		expect(css).toContain(":focus-visible");
		expect(html).toContain("Illustrative example");
	});

	it.each(templates)("$name has unique IDs and resolved local references", ({ html }) => {
		const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]!);
		expect(new Set(ids).size).toBe(ids.length);
		const refs = [
			...[...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]!),
			...[...html.matchAll(/aria-labelledby="([^"]+)"/g)].flatMap((match) => match[1]!.split(/\s+/)),
			...[...html.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]!),
		];
		expect(refs.length).toBeGreaterThan(0);
		for (const ref of refs) expect(ids, `reference ${ref}`).toContain(ref);
	});

	it("keeps the intentionally embedded common stylesheet synchronized", () => {
		const styles = templates.map(({ html }) => stylesheet(html));
		expect(new Set(styles).size).toBe(1);
	});

	it("keeps screen and print text/accent tokens above 4.5:1 on their surfaces", () => {
		const roots = [...stylesheet(templates[0]!.html).matchAll(/:root\s*\{([^}]+)\}/g)];
		expect(roots).toHaveLength(2);
		for (const root of roots) {
			const colors = Object.fromEntries([...root[1]!.matchAll(/--([\w-]+):\s*(#[\da-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));
			for (const background of ["bg", "surface", "surface-raised"]) {
				for (const foreground of ["text", "muted", "violet", "teal", "amber"]) {
					const a = luminance(colors[background]!);
					const b = luminance(colors[foreground]!);
					const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
					expect(ratio, `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
				}
			}
		}
	});
});
