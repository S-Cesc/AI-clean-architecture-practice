import { describe, expect, it, vi } from "vitest";
import type { Clock } from "@/application/ports/Clock";
import type { ExpenseRepository } from "@/application/ports/Expense-repository";
import { failure, type Result, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import {
	SubmitExpense,
	type SubmitExpenseInput,
} from "@/application/use-cases/Submit_expense";
import type { Expense } from "@/domain/entities/Expense";
import { User } from "@/domain/entities/User";
import type {
	ExpenseId,
	IdGenerator,
} from "@/domain/value-objects/Identifiers";
import { LocalDate } from "@/domain/value-objects/Local-date";

const today = LocalDate.parse("2026-01-15");
const requester = new User("u-req", "requester", "employee");

const clock = (d: LocalDate = today): Clock => ({ today: () => d });
const idGen = (id = "new-exp-id"): IdGenerator => ({
	generateNewId: async () => id,
});

function userRepo(retrieve: Result<User> = success(requester)): UserRepository {
	return {
		create: vi.fn(async () => success(requester.id)),
		save: vi.fn(async (u: User) => success(u)),
		retrieve: vi.fn(async () => retrieve),
	};
}

function expenditureRepo(create?: Result<ExpenseId>): ExpenseRepository {
	return {
		create: vi.fn(async (v: Expense) => create ?? success(v.id)),
		save: vi.fn(async (v: Expense) => success(v)),
		retrieve: vi.fn(async () => failure("not found")),
	};
}

const input = (over: Partial<SubmitExpenseInput> = {}): SubmitExpenseInput => ({
	date: LocalDate.parse("2026-01-10"),
	cat: "meals",
	description: "dinar",
	amount: 50, // euros; use case converts to cents
	requesterId: "u-req",
	...over,
});

function make(
	opts: {
		users?: UserRepository;
		expenditures?: ExpenseRepository;
		clock?: Clock;
		idGen?: IdGenerator;
	} = {},
) {
	const expenditures = opts.expenditures ?? expenditureRepo();
	const users = opts.users ?? userRepo();
	const uc = new SubmitExpense(
		expenditures,
		users,
		opts.clock ?? clock(),
		opts.idGen ?? idGen(),
	);
	return { uc, expenditures, users };
}

describe("SubmitExpense (use case)", () => {
	it("retrieves the requester by userId(input.requesterId)", async () => {
		const { uc, users } = make();
		await uc.execute(input({ requesterId: "u-req" }));
		expect(users.retrieve).toHaveBeenCalledWith("u-req");
	});

	it("returns failure('user_not_found') if requester can't be retrieved", async () => {
		const { uc } = make({ users: userRepo(failure("nope")) });
		const res = await uc.execute(input());
		expect(res).toEqual({
			ok: false,
			reason: "user_not_found",
			cause: failure("nope"),
		});
	});

	it("converts euros to integer cents (Math.round(amount * 100))", async () => {
		const { uc, expenditures } = make();
		await uc.execute(input({ amount: 12.345 }));
		const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
			.calls[0]?.[0] as Expense;
		expect(saved.toString()).toContain("amount=1235"); // Math.round(12.345*100)=1235
	});

	it("generates a new ExpenseId via idGen + generateNewExpenditureId", async () => {
		const { uc, expenditures } = make({ idGen: idGen("gen-id-123") });
		const res = await uc.execute(input());
		expect(res.ok).toBe(true);
		if (res.ok) expect(res.value.id).toBe("gen-id-123");
		const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
			.calls[0]?.[0] as Expense;
		expect(saved.id).toBe("gen-id-123");
	});

	it("uses clock.today() as currentDate for auto-approved/rejected", async () => {
		const { uc, expenditures } = make({
			clock: clock(LocalDate.parse("2026-01-20")),
		});
		await uc.execute(input({ amount: 50 })); // 5000 cents <= 10000 -> createApprovedExpense(currentDate=today)
		const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
			.calls[0]?.[0] as Expense;
		expect(saved.isResolved()).toBe(true);
		expect(saved.toString()).toContain("date=2026-01-20"); // resolveDate = clock.today()
	});

	it("clock.today() does NOT set resolveDate for a pending createExpense", async () => {
		const { uc, expenditures } = make({
			clock: clock(LocalDate.parse("2026-01-20")),
		});
		await uc.execute(input({ amount: 5000 })); // > 10000 cents -> pending
		const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
			.calls[0]?.[0] as Expense;
		expect(saved.isPending()).toBe(true);
		expect(saved.toString()).not.toContain("date="); // pending toString has no resolveDate
	});

	describe("personal expenses", () => {
		it("cat==='personal' -> createRejectedExpense ('personal expenditures won't be approved')", async () => {
			const { uc, expenditures } = make();
			await uc.execute(input({ cat: "personal", amount: 20 }));
			const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
				.calls[0]?.[0] as Expense;
			expect(saved.isPending()).toBe(false);
			expect(saved.isResolved()).toBe(true);
			expect(saved.rejectReason).toBe(
				"personal expenditures won't be approved",
			);
		});
	});

	describe("amount thresholds", () => {
		it("amount <= 10000 cents -> auto-approved (createApprovedExpense), resolverRole not used", async () => {
			const { uc, expenditures } = make();
			const res = await uc.execute(input({ amount: 50 })); // 5000 cents <= 10000
			const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
				.calls[0]?.[0] as Expense;
			expect(saved.isResolved()).toBe(true);
			expect(saved.rejectReason).toBeNull();
			expect(res.ok && res.value.resolverRole).toBeNull();
		});

		it("exactly 10000 cents -> approved boundary", async () => {
			const { uc } = make();
			const res = await uc.execute(input({ amount: 100 })); // 100 euros -> 10000 cents
			expect(res.ok && res.value.resolverRole).toBeNull();
		});

		it("amount > 10000 cents and <= 100000 -> pending, resolverRole 'manager'", async () => {
			const { uc, expenditures } = make();
			const res = await uc.execute(input({ amount: 500 })); // 50000 cents
			const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
				.calls[0]?.[0] as Expense;
			expect(saved.isPending()).toBe(true);
			expect(res.ok && res.value.resolverRole).toBe("manager");
		});

		it("amount > 100000 cents -> pending, resolverRole 'finance'", async () => {
			const { uc } = make();
			const res = await uc.execute(input({ amount: 5000 })); // 500000 cents
			expect(res.ok && res.value.resolverRole).toBe("finance");
		});

		it("exactly 100000 cents -> 'manager' boundary (not finance)", async () => {
			const { uc } = make();
			const res = await uc.execute(input({ amount: 1000 })); // 100000 cents
			expect(res.ok && res.value.resolverRole).toBe("manager");
		});
	});

	describe("persistence", () => {
		it("saves the created Expense and returns success(value)", async () => {
			const { uc, expenditures } = make();
			const res = await uc.execute(input());
			expect(expenditures.create).toHaveBeenCalledTimes(1);
			expect(res.ok).toBe(true);
		});

		it("returns failure('failure_to_save_expenditure') when save fails", async () => {
			const { uc } = make({ expenditures: expenditureRepo(failure("db")) });
			const res = await uc.execute(input());
			expect(res).toEqual({
				ok: false,
				reason: "failure_to_save_expenditure",
				cause: failure("db"),
			});
		});
	});

	it("passes requester (User) into the Expense; requesterId = requester.id", async () => {
		const { uc, expenditures } = make();
		await uc.execute(input());
		const saved = (expenditures.create as ReturnType<typeof vi.fn>).mock
			.calls[0]?.[0] as Expense;
		expect(saved.requesterId).toBe(requester.id);
	});
});
