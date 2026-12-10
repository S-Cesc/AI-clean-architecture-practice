import type { Brand } from "@/domain/shared/Brand";
import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";

// 1. Definició del tipus fent servir el genèric
export type Money = Brand<number, "Money">;

// 2. L'objecte company amb mètodes (existeix en temps d'execució)
export const Money = {
	create(cents: number): Money {
		if (cents <= 0 || !Number.isFinite(cents)) {
			throw new DomainRuleViolation(
				"The amount must be a positive number (> 0)",
			);
		} else if (!Number.isInteger(cents)) {
			throw new DomainRuleViolation("Money must be a whole number in cents");
		}
		return cents as Money;
	},

	toString(amount: Money): string {
		return `${(amount / 100).toFixed(2)} €`;
	},
};
