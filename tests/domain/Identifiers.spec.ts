import { describe, expect, it } from "vitest";
import type { Brand } from "@/domain/shared/Brand";
import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";
import {
	type ExpenseId,
	expenditureId,
	generateNewExpenseId,
	generateNewUserId,
	type IdGenerator,
	type UserId,
	userId,
} from "@/domain/value-objects/Identifiers";

describe("Identifiers", () => {
	describe("UserId / ExpenseId types", () => {
		it("are branded strings based on `Brand`, not plain strings", () => {
			const u: UserId = userId("u-1");
			const e: ExpenseId = expenditureId("e-1");
			// runtime it's just a string...
			expect(typeof u).toBe("string");
			expect(typeof e).toBe("string");
			// ...but branded types are nominal-ish; assignable to string, not back (compile-time)
			const s: string = u;
			expect(s).toBe("u-1");
			// type-level: UserId is `Brand<string, 'UserId'>`
			const _check: Brand<string, "UserId"> = u;
			expect(_check).toBe(u);
		});
	});

	describe("userId", () => {
		it("wraps a non-empty string", () => {
			expect(userId("u-1")).toBe("u-1");
		});

		it("trims surrounding whitespace", () => {
			expect(userId("  u-1  ")).toBe("u-1");
			expect(userId("\tu-1\n")).toBe("u-1");
		});

		it("accepts a uuid string (not required)", () => {
			const uuid = "c9a7f5a4-1e4d-4b3a-9d1e-2f6c8a9b0d1e";
			expect(userId(uuid)).toBe(uuid);
		});

		it("accepts non-uuid strings", () => {
			expect(userId("user-1")).toBe("user-1");
		});

		it("rejects empty / blank ids with DomainRuleViolation", () => {
			for (const bad of ["", "   ", "\t\n", "  \t "]) {
				expect(() => userId(bad)).toThrow(DomainRuleViolation);
				expect(() => userId(bad)).toThrow("User id cannot be empty");
			}
		});
	});

	describe("expenditureId", () => {
		it("wraps a non-empty string", () => {
			expect(expenditureId("e-1")).toBe("e-1");
		});

		it("trims surrounding whitespace", () => {
			expect(expenditureId("  e-1  ")).toBe("e-1");
		});

		it("accepts a uuid string (not required)", () => {
			const uuid = "c9a7f5a4-1e4d-4b3a-9d1e-2f6c8a9b0d1e";
			expect(expenditureId(uuid)).toBe(uuid);
		});

		it("accepts non-uuid strings", () => {
			expect(expenditureId("expenditure-1")).toBe("expenditure-1");
		});

		it("rejects empty / blank ids with DomainRuleViolation", () => {
			for (const bad of ["", "   ", "\t\n", "  \t "]) {
				expect(() => expenditureId(bad)).toThrow(DomainRuleViolation);
				expect(() => expenditureId(bad)).toThrow("Expense id cannot be empty");
			}
		});
	});

	describe("generateNewUserId", () => {
		it("returns `userId(await g.generateNewId())`", async () => {
			const g: IdGenerator = { generateNewId: async () => "u-1" };
			const id = await generateNewUserId(g);
			expect(id).toBe("u-1");
		});

		it("awaits the generator (async)", async () => {
			let called = false;
			const g: IdGenerator = {
				generateNewId: async () => {
					called = true;
					return "u-2";
				},
			};
			const id = await generateNewUserId(g);
			expect(called).toBe(true);
			expect(id).toBe("u-2");
		});

		it("trims whitespace and rejects empty generated ids", async () => {
			await expect(
				generateNewUserId({ generateNewId: async () => "  u-3  " }),
			).resolves.toBe("u-3");
			await expect(
				generateNewUserId({ generateNewId: async () => "   " }),
			).rejects.toThrow(DomainRuleViolation);
			await expect(
				generateNewUserId({ generateNewId: async () => "" }),
			).rejects.toThrow("User id cannot be empty");
		});
	});

	describe("generateNewExpenseId", () => {
		it("returns `expenditureId(await g.generateNewId())`", async () => {
			const g: IdGenerator = { generateNewId: async () => "e-1" };
			const id = await generateNewExpenseId(g);
			expect(id).toBe("e-1");
		});

		it("awaits the generator (async)", async () => {
			let called = false;
			const g: IdGenerator = {
				generateNewId: async () => {
					called = true;
					return "e-2";
				},
			};
			const id = await generateNewExpenseId(g);
			expect(called).toBe(true);
			expect(id).toBe("e-2");
		});

		it("trims whitespace and rejects empty generated ids", async () => {
			await expect(
				generateNewExpenseId({ generateNewId: async () => "  e-3  " }),
			).resolves.toBe("e-3");
			await expect(
				generateNewExpenseId({ generateNewId: async () => "   " }),
			).rejects.toThrow(DomainRuleViolation);
			await expect(
				generateNewExpenseId({ generateNewId: async () => "" }),
			).rejects.toThrow("Expense id cannot be empty");
		});
	});
});
