import type {
	IResolveExpenseUseCase,
	ResolveExpenseInput,
	ResolveExpenseResult,
} from "../Resolve-expense";
import type { IResolveExpense } from "./IResolve-expense";

export abstract class ResolveExpenseBase implements IResolveExpenseUseCase {
	protected context: IResolveExpense;

	constructor(context: IResolveExpense) {
		this.context = context;
	}

	abstract execute(input: ResolveExpenseInput): Promise<ResolveExpenseResult>;
}
