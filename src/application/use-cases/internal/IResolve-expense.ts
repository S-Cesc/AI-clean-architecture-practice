import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import type { Result } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import type { ResolveExpenseInput } from "@/application/use-cases/Resolve-expense";
import type { Expense } from "@/domain/entities/Expense";
import type { User } from "@/domain/entities/User";
import type { LocalDate } from "@/domain/value-objects/Local-date";

export interface IResolveExpense {
	readonly expenseRepository: ExpenseRepository;
	readonly userRepository: UserRepository;
	readonly clock: Clock;
	internalHelper(
		input: ResolveExpenseInput,
	): Promise<Result<{ date: LocalDate; expense: Expense; resolver: User }>>;
}
