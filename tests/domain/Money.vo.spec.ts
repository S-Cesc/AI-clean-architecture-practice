import { describe, expect, it } from "vitest";
import { Money } from "../../src/domain/value-objects/Money.vo";

describe("Money Value Object", () => {
	it("creates valid money instance", () => {
		const price = Money.create(100);
		expect(price).toBe(100);
	});

	it("throws an error when amount is negative", () => {
		expect(() => Money.create(-10)).toThrow(
			"The amount must be a positive number (> 0)",
		);
	});

	it("considers two Money objects with same amount and currency equal", () => {
		const a = Money.create(50);
		const b = Money.create(50);
		expect(a === b).toBe(true);
	});

	describe("Money.create", () => {
		it("accepts positive integer cents", () => {
			expect(Money.create(1)).toBe(1);
			expect(Money.create(100)).toBe(100);
			expect(Money.create(100000)).toBe(100000);
		});

		it("rejects zero / negative amounts", () => {
			for (const bad of [0, -1, -100, -0.5]) {
				expect(() => Money.create(bad)).toThrow(
					"The amount must be a positive number (> 0)",
				);
			}
		});

		it("rejects non-finite amounts (NaN / Infinity / -Infinity)", () => {
			for (const bad of [NaN, Infinity, -Infinity]) {
				expect(() => Money.create(bad)).toThrow(
					"The amount must be a positive number (> 0)",
				);
			}
		});

		it("rejects non-integer amounts", () => {
			for (const bad of [1.5, 0.1, 99.99]) {
				expect(() => Money.create(bad)).toThrow(
					"Money must be a whole number in cents",
				);
			}
		});
	});

	describe("Money.toString", () => {
		it("formats cents as euros with two decimals", () => {
			expect(Money.toString(Money.create(12345))).toBe("123.45 €");
			expect(Money.toString(Money.create(100))).toBe("1.00 €");
			expect(Money.toString(Money.create(1))).toBe("0.01 €");
			expect(Money.toString(Money.create(999999))).toBe("9999.99 €");
		});
	});
});
