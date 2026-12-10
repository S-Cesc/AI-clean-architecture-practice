import type { Result } from "@/application/ports/Result";
import { failure, success } from "@/application/ports/Result";
import type { ExpenseId } from "@/domain/value-objects/Identifiers";
import type { IResolveExpense } from "./internal/IResolve-expense";
import { ResolveExpenseBase } from "./internal/Resolve-expense-base";
import type {
	IResolveExpenseUseCase,
	ResolveExpenseInput,
} from "./Resolve-expense";

export type ApproveExpenseResult = Result<{ id: ExpenseId; approved: true }>;

export interface IApproveExpenseUseCase extends IResolveExpenseUseCase {
	execute(input: ResolveExpenseInput): Promise<ApproveExpenseResult>;
}

export class ApproveExpense
	extends ResolveExpenseBase
	implements IApproveExpenseUseCase
{
	constructor(context: IResolveExpense) {
		super(context);
	}

	async execute(input: ResolveExpenseInput): Promise<ApproveExpenseResult> {
		const conditionsResult = await this.context.internalHelper(input);
		if (!conditionsResult.ok) {
			return failure(conditionsResult.reason);
		}
		const { date, expense, resolver } = conditionsResult.value;

		expense.approve(resolver, date);
		const result = await this.context.expenseRepository.save(expense);
		if (!result.ok) {
			return failure(result.reason);
		} else {
			return success({ id: result.value.id, approved: true });
		}
	}
}
