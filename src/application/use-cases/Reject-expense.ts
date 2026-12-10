import type { Result } from "@/application/ports/Result";
import { failure, success } from "@/application/ports/Result";
import type { ExpenseId } from "@/domain/value-objects/Identifiers";
import type { IResolveExpense } from "./internal/IResolve-expense";
import { ResolveExpenseBase } from "./internal/Resolve-expense-base";
import type {
	IResolveExpenseUseCase,
	ResolveExpenseInput,
} from "./Resolve-expense";

export type RejectExpenseInput = {
	id: ExpenseId;
	resolverId: string;
	reason: string;
};

export type RejectExpenseResult = Result<{ id: ExpenseId; approved: false }>;

export interface IRejectExpenseUseCase extends IResolveExpenseUseCase {
	execute(input: ResolveExpenseInput): Promise<RejectExpenseResult>;
}

export class RejectExpense
	extends ResolveExpenseBase
	implements IRejectExpenseUseCase
{
	constructor(context: IResolveExpense) {
		super(context);
	}

	async execute(input: RejectExpenseInput): Promise<RejectExpenseResult> {
		const conditionsResult = await this.context.internalHelper(input);
		if (!conditionsResult.ok) {
			return failure(conditionsResult.reason);
		}
		const { date, expense, resolver } = conditionsResult.value;

		expense.reject(resolver, date, input.reason);
		const result = await this.context.expenseRepository.save(expense);
		if (!result.ok) {
			return failure(result.reason);
		} else {
			return success({ id: result.value.id, approved: false });
		}
	}
}
