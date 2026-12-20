import { describe, it, expect } from "bun:test";
import { matchesPattern, validatePaths } from "../../src/auto-approval/index.js";

describe("matchesPattern", () => {
	it("matches an exact file path", () => {
		// Arrange
		const file = "src/index.ts";
		const pattern = "src/index.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("single wildcard '*.ts' matches 'foo.ts'", () => {
		// Arrange
		const file = "foo.ts";
		const pattern = "*.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("single wildcard does not match across directory boundaries", () => {
		// Arrange — *.ts must not match src/foo.ts
		const file = "src/foo.ts";
		const pattern = "*.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(false);
	});

	it("double wildcard '**/*.ts' matches nested files", () => {
		// Arrange
		const file = "src/utils/helpers.ts";
		const pattern = "**/*.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("double wildcard 'src/**' matches everything under src/", () => {
		// Arrange
		const file = "src/components/Button.tsx";
		const pattern = "src/**";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("pattern '**/*' matches everything", () => {
		// Arrange
		const file = "deeply/nested/path/file.txt";
		const pattern = "**/*";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("directory glob 'src/*.ts' matches files directly in src/", () => {
		// Arrange
		const file = "src/index.ts";
		const pattern = "src/*.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("directory glob 'src/*.ts' does not match files in subdirectories", () => {
		// Arrange
		const file = "src/utils/helper.ts";
		const pattern = "src/*.ts";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(false);
	});

	it("pattern with dots '*.config.js' matches 'eslint.config.js'", () => {
		// Arrange
		const file = "eslint.config.js";
		const pattern = "*.config.js";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});

	it("double wildcard between slashes matches zero or more path segments", () => {
		// Arrange
		const pattern = "src/**/index.ts";

		// Act
		const direct = matchesPattern("src/index.ts", pattern);
		const nested = matchesPattern("src/a/b/index.ts", pattern);
		const other = matchesPattern("src/a/other.ts", pattern);

		// Assert
		expect(direct).toBe(true);
		expect(nested).toBe(true);
		expect(other).toBe(false);
	});

	it("standalone double wildcard matches across directory boundaries", () => {
		// Arrange
		const file = "src/utils/helpers.ts";

		// Act
		const bare = matchesPattern(file, "**");
		const prefixed = matchesPattern(file, "src**");
		const otherPrefix = matchesPattern(file, "docs**");

		// Assert
		expect(bare).toBe(true);
		expect(prefixed).toBe(true);
		expect(otherPrefix).toBe(false);
	});

	it("double wildcard matches a file name that contains a line break", () => {
		// Arrange — Git allows a line break in a file name
		const file = "secrets/a\nb.pem";
		const pattern = "secrets/**";

		// Act
		const result = matchesPattern(file, pattern);

		// Assert
		expect(result).toBe(true);
	});
});

describe("matchesPattern treats regex syntax as literal text", () => {
	const literalCases: Array<{ pattern: string; matches: string; rejects: string }> = [
		{ pattern: "docs/x|.*", matches: "docs/x|.*", rejects: "secrets/key.pem" },
		{ pattern: "src/(a|b).ts", matches: "src/(a|b).ts", rejects: "src/a.ts" },
		{ pattern: "a[1].md", matches: "a[1].md", rejects: "a1.md" },
		{ pattern: "a{2}.md", matches: "a{2}.md", rejects: "aa.md" },
		{ pattern: "src\\d.ts", matches: "src\\d.ts", rejects: "src1.ts" },
		{ pattern: "a.b", matches: "a.b", rejects: "axb" },
		{ pattern: "a+.md", matches: "a+.md", rejects: "aa.md" },
		{ pattern: "ab?.md", matches: "ab?.md", rejects: "a.md" },
		{ pattern: "a^b$c", matches: "a^b$c", rejects: "abc" },
	];

	for (const { pattern, matches, rejects } of literalCases) {
		it(`'${pattern}' matches only itself`, () => {
			// Act
			const same = matchesPattern(matches, pattern);
			const different = matchesPattern(rejects, pattern);

			// Assert
			expect(same).toBe(true);
			expect(different).toBe(false);
		});
	}

	// A file equal to its pattern returns before the pattern is compiled, so
	// these cases add a wildcard to make every match go through the regex.
	const metacharacters = ["\\", "^", "$", ".", "+", "?", "(", ")", "[", "]", "{", "}", "|"];

	for (const char of metacharacters) {
		it(`'${char}' next to a wildcard matches only the same character`, () => {
			// Arrange
			const pattern = `dir/a${char}b*.md`;

			// Act
			const withChar = matchesPattern(`dir/a${char}bnote.md`, pattern);
			const withoutChar = matchesPattern("dir/abnote.md", pattern);
			const otherChar = matchesPattern("dir/a_bnote.md", pattern);

			// Assert
			expect(withChar).toBe(true);
			expect(withoutChar).toBe(false);
			expect(otherChar).toBe(false);
		});
	}

	it("keeps wildcards working next to escaped characters", () => {
		// Arrange
		const pattern = "pkg/[app]/*.(test).ts";

		// Act
		const literal = matchesPattern("pkg/[app]/foo.(test).ts", pattern);
		const regexReading = matchesPattern("pkg/a/foo.test.ts", pattern);

		// Assert
		expect(literal).toBe(true);
		expect(regexReading).toBe(false);
	});

	it("does not throw on unbalanced brackets", () => {
		// Arrange
		const patterns = ["docs/(unclosed/*", "docs/[unclosed/*", "docs/*\\"];

		// Act
		const run = () => patterns.map((pattern) => matchesPattern("docs/readme.md", pattern));

		// Assert
		expect(run).not.toThrow();
		expect(run()).toEqual([false, false, false]);
	});

	it("does not treat the text 'STARSTAR' as a wildcard", () => {
		// Arrange
		const pattern = "docs/STARSTAR.md";

		// Act
		const literal = matchesPattern("docs/STARSTAR.md", pattern);
		const nested = matchesPattern("docs/anything/secret.md", pattern);

		// Assert
		expect(literal).toBe(true);
		expect(nested).toBe(false);
	});
});

describe("validatePaths", () => {
	it("passes when files match include patterns", () => {
		// Arrange
		const files = ["src/index.ts", "src/utils.ts"];
		const filters = ["src/**/*.ts"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(true);
	});

	it("fails when no files match include patterns", () => {
		// Arrange
		const files = ["dist/index.js", "dist/utils.js"];
		const filters = ["src/**/*.ts"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(false);
	});

	it("exclusion patterns remove matching files before inclusion check", () => {
		// Arrange — only src/index.ts remains after exclusion of utils.ts
		const files = ["src/index.ts", "src/utils.ts"];
		const filters = ["src/**/*.ts", "!src/utils.ts"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(true);
	});

	it("fails when ALL files match exclusion patterns (only exclusions, no includes)", () => {
		// Arrange
		const files = ["dist/index.js", "dist/utils.js"];
		const filters = ["!dist/**"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(false);
		expect(result.message).toContain("exclusion");
	});

	it("mixed include and exclude: exclude takes priority over include", () => {
		// Arrange — dist/index.js matches both include '**/*.js' and exclude '!dist/**'
		// After exclusion all files are removed, so no files match the include pattern
		const files = ["dist/index.js"];
		const filters = ["**/*.js", "!dist/**"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(false);
	});

	it("passes when the path filters list is empty (no filtering)", () => {
		// Arrange
		const files = ["anything.txt"];
		const filters: string[] = [];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.passed).toBe(true);
	});

	it("returns a check result with name 'Paths'", () => {
		// Arrange
		const files = ["src/index.ts"];
		const filters = ["**/*.ts"];

		// Act
		const result = validatePaths(files, filters);

		// Assert
		expect(result.name).toBe("Paths");
	});
});
