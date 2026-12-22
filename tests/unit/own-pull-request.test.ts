import { describe, it, expect } from "bun:test";
import { isOwnPullRequest } from "../../src/auto-approval/index.js";

describe("isOwnPullRequest", () => {
	it("matches an app that opened the pull request", () => {
		expect(isOwnPullRequest("release-bot[bot]", "release-bot[bot]")).toBe(true);
		expect(isOwnPullRequest("Release-Bot[bot]", "release-bot")).toBe(true);
	});

	it("does not match another author", () => {
		expect(isOwnPullRequest("release-bot[bot]", "code-owner")).toBe(false);
		expect(isOwnPullRequest("dependabot[bot]", "github-actions[bot]")).toBe(false);
	});

	it("does not match an empty login", () => {
		expect(isOwnPullRequest("", "")).toBe(false);
	});
});
