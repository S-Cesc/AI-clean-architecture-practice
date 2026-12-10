import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import type { Result } from "@/application/ports/Result";
import { failure, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import type { Expense } from "@/domain/entities/Expense";
import type { User } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import { isLowerRole } from "@/domain/shared/Role";
import type { ExpenseId } from "@/domain/value-objects/Identifiers";
import { userId } from "@/domain/value-objects/Identifiers";
import type { LocalDate } from "@/domain/value-objects/Local-date";
import { ApproveExpense } from "./Approve-expense";
import type { IResolveExpense } from "./internal/IResolve-expense";
import { RejectExpense } from "./Reject-expense";

export type ResolveExpenseInput = Readonly<{
	id: ExpenseId;
	resolverId: string;
}>;

export type ResolveExpenseResult = Result<{ id: ExpenseId; approved: boolean }>;

export interface IResolveExpenseUseCase {
	execute(input: ResolveExpenseInput): Promise<ResolveExpenseResult>;
}

export class ResolveExpense {
	constructor(
		private readonly expenseRepository: ExpenseRepository,
		private readonly userRepository: UserRepository,
		private readonly clock: Clock,
	) {}

	static approveExpense = ApproveExpense;
	static rejectExpense = RejectExpense;

	private async resolveConditions(
		input: ResolveExpenseInput,
	): Promise<Result<{ date: LocalDate; expense: Expense; resolver: User }>> {
		const resolver = await this.userRepository.retrieve(
			userId(input.resolverId),
		);

		if (!resolver.ok) {
			return failure("resolver_user_not_found", resolver);
		} else if (isLowerRole(resolver.value.role, "manager" as Role)) {
			return failure("application_not_available_for_plain_employees");
		}

		const today = this.clock.today();
		const expense = await this.expenseRepository.retrieve(input.id);

		if (!expense.ok) {
			return failure("expense_to_resolve_not_found", expense);
		} else if (!expense.value.isPending) {
			return failure("Nobody_can_alter_approved-rejected_expenses");
		} else if (expense.value.date < today) {
			return failure("Failure:_Is_that_a_future_expense?");
		} else if (expense.value.requesterId === resolver.value.id) {
			return failure("Nobody_can_aprove_its_own_expenses");
		} else if (
			expense.value.resolverRole === undefined ||
			expense.value.resolverRole === null
		) {
			return failure("This_expense_requires_resolverRole_to_be_resolved");
		} else if (isLowerRole(resolver.value.role, expense.value.resolverRole)) {
			return failure(
				`This_expense_requires_${expense.value.resolverRole}_to_be_resolved`,
			);
		}

		const result = {
			date: today,
			expense: expense.value,
			resolver: resolver.value,
		};
		return success(result);
	}

	private createContext(): IResolveExpense {
		return {
			expenseRepository: this.expenseRepository,
			userRepository: this.userRepository,
			clock: this.clock,
			internalHelper: (input: ResolveExpenseInput) =>
				this.resolveConditions(input),
		};
	}

	createApproveExpense() {
		return new ApproveExpense(this.createContext());
	}

	createRejectExpense() {
		return new RejectExpense(this.createContext());
	}
}
