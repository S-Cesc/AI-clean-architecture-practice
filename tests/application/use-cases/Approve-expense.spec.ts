import { describe, expect, it, vi } from "vitest";
import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import { failure, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import { ApproveExpense } from "@/application/use-cases/Approve-expense";
import type { IResolveExpense } from "@/application/use-cases/internal/IResolve-expense";
import type { ResolveExpenseInput } from "@/application/use-cases/Resolve-expense";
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
	const approve = vi.spyOn(expense, "approve");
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
		retrieveExpense: vi.fn(),
	} as unknown as ExpenseRepository;

	const context: IResolveExpense = {
		expenseRepository,
		userRepository: {} as UserRepository,
		clock: { today: () => today } as Clock,
		internalHelper,
	};

	return { context, internalHelper, save, expense, approve };
}

const input: ResolveExpenseInput = { id, resolverId: resolver.id };

describe("ApproveExpense", () => {
	it("approves a pending expense returned by internalHelper and saves it", async () => {
		const { context, internalHelper, save, expense, approve } = makeCtx();
		const uc = new ApproveExpense(context);

		const res = await uc.execute(input);

		expect(internalHelper).toHaveBeenCalledWith(input);
		expect(approve).toHaveBeenCalledWith(resolver, today); // approve(resolver, date)
		expect(save).toHaveBeenCalledWith(expense);
		expect(res).toEqual(success({ id, approved: true }));
		if (res.ok) expect(res.value.approved).toBe(true);
	});

	it("returns `id` from the saved expense, not the original", async () => {
		const savedOther = makePending();
		// force a saved value with a different id
		const saved = Expense.createExpense(
			expenditureId("exp-saved"),
			LocalDate.parse("2026-01-10"),
			"meals",
			"x",
			4500,
			requester,
			"manager",
		);
		void savedOther;
		const { context } = makeCtx({ save: success(saved) });
		const res = await new ApproveExpense(context).execute(input);
		expect(res).toEqual(
			success({ id: expenditureId("exp-saved"), approved: true }),
		);
	});

	it("propagates `conditionsResult.reason` when internalHelper fails", async () => {
		const { context, save, approve } = makeCtx({
			conditions: failure("expense_to_resolve_not_found"),
		});
		const res = await new ApproveExpense(context).execute(input);
		expect(res).toEqual(failure("expense_to_resolve_not_found"));
		expect(approve).not.toHaveBeenCalled();
		expect(save).not.toHaveBeenCalled();
	});

	it("returns failure(result.reason) when save fails", async () => {
		const { context, approve } = makeCtx({
			save: failure("failure_to_save_expenditure"),
		});
		const res = await new ApproveExpense(context).execute(input);
		expect(res).toEqual(failure("failure_to_save_expenditure"));
		expect(approve).toHaveBeenCalled(); // conditions ok + approve happened; only persistence failed
	});
});
