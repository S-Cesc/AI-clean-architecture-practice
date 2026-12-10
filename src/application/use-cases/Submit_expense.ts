import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import { failure, type Result, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import { type ExpCat, Expense } from "@/domain/entities/Expense";
import type { Role } from "@/domain/shared/Role";
import type {
	ExpenseId,
	IdGenerator,
} from "@/domain/value-objects/Identifiers";
import {
	generateNewExpenseId,
	userId,
} from "@/domain/value-objects/Identifiers";
import type { LocalDate } from "@/domain/value-objects/Local-date";
import { Money } from "@/domain/value-objects/Money.vo";

export type SubmitExpenseInput = Readonly<{
	date: LocalDate;
	cat: ExpCat;
	description: string;
	amount: number;
	requesterId: string;
}>;

export type SubmitExpenseResult = Result<{
	id: ExpenseId;
	resolverRole: Role | null;
}>;

export interface SubmitExpenseUseCase {
	execute(input: SubmitExpenseInput): Promise<SubmitExpenseResult>;
}

export class SubmitExpense implements SubmitExpenseUseCase {
	constructor(
		private readonly expenseRepository: ExpenseRepository,
		private readonly userRepository: UserRepository,
		private readonly clock: Clock,
		private readonly idGen: IdGenerator,
	) {}

	async execute(input: SubmitExpenseInput): Promise<SubmitExpenseResult> {
		const requester = await this.userRepository.retrieve(
			userId(input.requesterId),
		);

		if (!requester.ok) {
			return failure("user_not_found", requester);
		}

		const amount = Money.create(Math.round(input.amount * 100));
		const expenseId = await generateNewExpenseId(this.idGen);
		const today = this.clock.today();
		let value: Expense;
		let resolverRole: Role | null = null;

		if (input.cat === "personal") {
			value = Expense.createRejectedExpense(
				expenseId,
				input.date,
				input.cat,
				input.description,
				amount,
				requester.value,
				today,
				"personal expenditures won't be approved",
			);
		} else {
			if (amount <= 10000) {
				value = Expense.createApprovedExpense(
					expenseId,
					input.date,
					input.cat,
					input.description,
					amount,
					requester.value,
					today,
				);
			} else {
				resolverRole = amount > 100000 ? "finance" : "manager";
				value = Expense.createExpense(
					expenseId,
					input.date,
					input.cat,
					input.description,
					amount,
					requester.value,
					resolverRole,
				);
			}
		}
		const result = await this.expenseRepository.create(value);

		if (result.ok) {
			return success(value);
		} else {
			return failure("failure_to_save_expenditure", result);
		}
	}
}
