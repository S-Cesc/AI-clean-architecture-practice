import { describe, expect, it, vi } from "vitest";
import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import { failure, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import type { IResolveExpense } from "@/application/use-cases/internal/IResolve-expense";
import {
	RejectExpense,
	type RejectExpenseInput,
} from "@/application/use-cases/Reject-expense";
import { Expense } from "@/domain/entities/Expense";
import { User } from "@/domain/entities/User";
import {
	type ExpenseId,
	expenditureId,
} from "@/domain/value-objects/Identifiers";
import { LocalDate } from "@/domain/value-objects/Local-date";

const today = LocalDate.parse("2026-01-15");

const requester = new User("u-req", "requester", "employee");
const resolver = new User("mgr-1", "manager", "manager");

const id: ExpenseId = expenditureId("exp-1");

function makePending(): Expense {
	return Expense.createExpense(
		id,
		LocalDate.parse("2026-01-10"),
		"meals",
		"dinar",
		4500,
		requester,
		"manager",
	);
}

function makeCtx(
	opts: {
		conditions?: Awaited<ReturnType<IResolveExpense["internalHelper"]>>;
		save?: Awaited<ReturnType<ExpenseRepository["save"]>>;
	} = {},
) {
	const expense = makePending();
	const reject = vi.spyOn(expense, "reject");
	const internalHelper = vi.fn(
		async () => opts.conditions ?? success({ date: today, expense, resolver }),
	);
	const save = vi.fn(async () => opts.save ?? success(expense));

	const expenseRepository = {
		save,
		create: vi.fn(),
		retrieve: vi.fn(),
		createExpense: vi.fn(),
		saveExpense: vi.fn(),
		retrieveExpenditure: vi.fn(),
	} as unknown as ExpenseRepository;

	const context: IResolveExpense = {
		expenseRepository,
		userRepository: {} as UserRepository,
		clock: { today: () => today } as Clock,
		internalHelper,
	};

	return { context, internalHelper, save, expense, reject };
}

const input: RejectExpenseInput = {
	id,
	resolverId: resolver.id,
	reason: "No budget",
};

describe("RejectExpense", () => {
	it("rejects a pending expense with `input.reason`, saves it, returns approved=false", async () => {
		const { context, internalHelper, save, expense, reject } = makeCtx();
		const uc = new RejectExpense(context);

		const res = await uc.execute(input);

		// `internalHelper` receives `ResolveExpenseInput`; `reason` comes from `RejectExpenseInput`
		expect(internalHelper).toHaveBeenCalledWith(input);
		expect(reject).toHaveBeenCalledWith(resolver, today, "No budget"); // reject(resolver, date, reason)
		expect(save).toHaveBeenCalledWith(expense);
		expect(res).toEqual(success({ id, approved: false }));
		if (res.ok) expect(res.value.approved).toBe(false);
	});

	it("returns `id` from the saved expense", async () => {
		const saved = Expense.createExpense(
			expenditureId("exp-saved"),
			LocalDate.parse("2026-01-10"),
			"meals",
			"x",
			4500,
			requester,
			"manager",
		);
		const { context } = makeCtx({ save: success(saved) });
		const res = await new RejectExpense(context).execute(input);
		expect(res).toEqual(
			success({ id: expenditureId("exp-saved"), approved: false }),
		);
	});

	it("propagates `conditionsResult.reason` when internalHelper fails", async () => {
		const { context, save, reject } = makeCtx({
			conditions: failure("Nobody_can_aprove_its_own_expenses"),
		});
		const res = await new RejectExpense(context).execute(input);
		expect(res).toEqual(failure("Nobody_can_aprove_its_own_expenses"));
		expect(reject).not.toHaveBeenCalled();
		expect(save).not.toHaveBeenCalled();
	});

	it("returns failure(result.reason) when save fails", async () => {
		const { context, reject } = makeCtx({
			save: failure("failure_to_save_expenditure"),
		});
		const res = await new RejectExpense(context).execute(input);
		expect(res).toEqual(failure("failure_to_save_expenditure"));
		expect(reject).toHaveBeenCalledWith(resolver, today, "No budget"); // rejected in memory; persistence failed
	});
});
