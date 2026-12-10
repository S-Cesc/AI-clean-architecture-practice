import type { Expense } from "@/domain/entities/Expense";
import type { ExpenseId } from "@/domain/value-objects/Identifiers";
import type { Persistence } from "./Persistence";
import type { Result } from "./Result";

export interface ExpenseRepository extends Persistence<Expense, ExpenseId> {
	create: (value: Expense) => Promise<Result<ExpenseId>>;
	retrieve: (id: ExpenseId) => Promise<Result<Expense>>;
}
