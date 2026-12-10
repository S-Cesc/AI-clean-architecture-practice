import type { Brand } from "@/domain/shared/Brand";
import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";

// `UserId` / `ExpenseId` are branded strings, defined in terms of `Brand`
// (src/domain/shared/Brand.ts). `Uuid<B>` is `Brand<string, B>`, so these are
// equivalent to `Uuid<'UserId'>` / `Uuid<'ExpenseId'>`, but explicit.
export type UserId = Brand<string, "UserId">;
export type ExpenseId = Brand<string, "ExpenseId">;

export interface IdGenerator {
	generateNewId(): Promise<string>;
}

// Simple string-based identifier constructors (trim + non-empty), preserved.
function createIdentifier<T extends string>(value: string, name: string): T {
	const normalized = value.trim();

	if (normalized.length === 0) {
		throw new DomainRuleViolation(`${name} cannot be empty`);
	}

	return normalized as T;
}

export const userId = (value: string): UserId =>
	createIdentifier<UserId>(value, "User id");

export const expenditureId = (value: string): ExpenseId =>
	createIdentifier<ExpenseId>(value, "Expense id");

export async function generateNewUserId(g: IdGenerator): Promise<UserId> {
	const newId = await g.generateNewId();
	return userId(newId);
}

export async function generateNewExpenseId(g: IdGenerator): Promise<ExpenseId> {
	const newId = await g.generateNewId();
	return expenditureId(newId);
}
