import { describe, expect, it } from "vitest";
import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";
import { LocalDate } from "@/domain/value-objects/Local-date";

describe("LocalDate", () => {
	describe("parse", () => {
		it("parses a valid YYYY-MM-DD calendar day", () => {
			const d = LocalDate.parse("2026-01-01");
			expect(d.toString()).toBe("2026-01-01");
		});

		it("is a value object: same day -> equals", () => {
			expect(
				LocalDate.parse("2026-01-01").equals(LocalDate.parse("2026-01-01")),
			).toBe(true);
		});

		it.each([
			["2026-1-1", "non-padded"],
			["2026-01-1", "non-padded day"],
			["2026-13-01", "month 13"],
			["2026-00-01", "month 0"],
			["2026-01-32", "day 32"],
			["2026-01-00", "day 0"],
			["2026-02-30", "invalid calendar day (Feb 30)"],
			["2026-02-29", "not a leap year"],
			["2025-02-29", "not a leap year (2025)"],
			["2026-01-01T00:00:00.000Z", "datetime not allowed"],
			["not-a-date", "garbage"],
			["", "empty"],
			["01-01-2026", "wrong order"],
		])("rejects invalid input %s (%s) with DomainRuleViolation", (value) => {
			expect(() => LocalDate.parse(value)).toThrow(DomainRuleViolation);
		});

		it("accepts a valid leap day", () => {
			expect(LocalDate.parse("2024-02-29").toString()).toBe("2024-02-29");
		});

		it("rejects wrong format with message 'Date must use YYYY-MM-DD format'", () => {
			expect(() => LocalDate.parse("nope")).toThrow(
				"Date must use YYYY-MM-DD format",
			);
		});

		it("rejects invalid calendar day with message 'Date is not a valid calendar day'", () => {
			expect(() => LocalDate.parse("2026-02-30")).toThrow(
				"Date is not a valid calendar day",
			);
		});
	});

	describe("fromDate", () => {
		it("builds a LocalDate from a JS Date (UTC day)", () => {
			const d = LocalDate.fromDate(new Date("2026-01-02T15:30:00.000Z"));
			expect(d.toString()).toBe("2026-01-02"); // UTC parts; time-of-day dropped
		});

		it("uses UTC fields (not local timezone)", () => {
			// 2026-01-01T23:30Z -> UTC day 2026-01-01
			expect(
				LocalDate.fromDate(new Date("2026-01-01T23:30:00.000Z")).toString(),
			).toBe("2026-01-01");
		});
	});

	describe("plusDays", () => {
		it("adds days", () => {
			expect(LocalDate.parse("2026-01-01").plusDays(1).toString()).toBe(
				"2026-01-02",
			);
			expect(LocalDate.parse("2026-01-31").plusDays(1).toString()).toBe(
				"2026-02-01",
			); // month rollover
			expect(LocalDate.parse("2026-01-01").plusDays(0).toString()).toBe(
				"2026-01-01",
			);
		});

		it("subtracts days with negative integers", () => {
			expect(LocalDate.parse("2026-01-02").plusDays(-1).toString()).toBe(
				"2026-01-01",
			);
		});

		it("rejects non-integer days with DomainRuleViolation", () => {
			const d = LocalDate.parse("2026-01-01");
			expect(() => d.plusDays(1.5)).toThrow(DomainRuleViolation);
			expect(() => d.plusDays(NaN)).toThrow(DomainRuleViolation);
			expect(() => d.plusDays(Infinity)).toThrow(DomainRuleViolation);
			expect(() => d.plusDays(1.5)).toThrow("Days must be an integer");
		});

		it("returns a new immutable LocalDate; original unchanged", () => {
			const d = LocalDate.parse("2026-01-01");
			const d2 = d.plusDays(5);
			expect(d.toString()).toBe("2026-01-01");
			expect(d2.toString()).toBe("2026-01-06");
		});
	});

	describe("equals / isBefore / isAfter", () => {
		const a = LocalDate.parse("2026-01-01");
		const b = LocalDate.parse("2026-01-02");
		const a2 = LocalDate.parse("2026-01-01");

		it("equals", () => {
			expect(a.equals(a2)).toBe(true);
			expect(a.equals(b)).toBe(false);
		});
		it("isBefore", () => {
			expect(a.isBefore(b)).toBe(true);
			expect(b.isBefore(a)).toBe(false);
			expect(a.isBefore(a2)).toBe(false);
		});
		it("isAfter", () => {
			expect(b.isAfter(a)).toBe(true);
			expect(a.isAfter(b)).toBe(false);
			expect(a.isAfter(a2)).toBe(false);
		});
	});

	describe("toString", () => {
		it("returns ISO YYYY-MM-DD", () => {
			expect(LocalDate.parse("2026-01-01").toString()).toBe("2026-01-01");
			expect(LocalDate.parse("2024-02-29").toString()).toBe("2024-02-29");
		});
	});
});
