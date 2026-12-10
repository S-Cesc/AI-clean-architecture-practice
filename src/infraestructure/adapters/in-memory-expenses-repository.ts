import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import { failure, type Result, success } from "@/application/ports/Result";
import type { Expense } from "@/domain/entities/Expense";
import type { ExpenseId } from "@/domain/value-objects/Identifiers";

export class InMemoryExpensesRepository implements ExpenseRepository {
	private readonly expenses = new Map<ExpenseId, Expense>();

	constructor(seed?: { expenses?: readonly Expense[] }) {
		for (const exp of seed?.expenses ?? []) {
			this.expenses.set(exp.id, exp);
		}
	}

	async create(value: Expense): Promise<Result<ExpenseId>> {
		this.expenses.set(value.id, value);
		return success(value.id);
	}

	async save(value: Expense): Promise<Result<Expense>> {
		if (!this.expenses.has(value.id)) {
			return failure("Expense not found in repository");
		} else {
			this.expenses.set(value.id, value);
			return success(value);
		}
	}

	async retrieve(id: ExpenseId): Promise<Result<Expense>> {
		const found = this.expenses.get(id);
		if (found === undefined) return failure("Expense not found in repository");
		return success(found);
	}

	async list(): Promise<readonly Expense[]> {
		return [...this.expenses.values()];
	}

	async listPending(): Promise<readonly Expense[]> {
		return [...this.expenses.values()].filter((expense) => expense.isPending());
	}
}
