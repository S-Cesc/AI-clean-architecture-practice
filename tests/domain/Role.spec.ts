import { describe, expect, it } from "vitest";
import { isLowerRole } from "../../src/domain/shared/Role";

describe("Role Value Object", () => {
	it("compares different roles", () => {
		const a = "employee";
		const b = "manager";
		const c = "finance";
		expect(isLowerRole(a, b)).toBe(true);
		expect(isLowerRole(b, c)).toBe(true);
		expect(isLowerRole(a, c)).toBe(true);
		expect(isLowerRole(a, a)).toBe(false);
		expect(isLowerRole(b, b)).toBe(false);
		expect(isLowerRole(c, c)).toBe(false);
		expect(isLowerRole(b, a)).toBe(false);
		expect(isLowerRole(c, b)).toBe(false);
		expect(isLowerRole(c, a)).toBe(false);
	});
});
