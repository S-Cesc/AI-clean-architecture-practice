import { describe, expect, it } from "vitest";
import { Expense } from "@/domain/entities/Expense";
import { User } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import { LocalDate } from "@/domain/value-objects/Local-date";
import type { ExpenseView } from "@/expense-visibility";
import { filterExpensesForUser } from "@/expense-visibility";

const employee = new User("employee-1", "Anna", "employee");
const manager = new User("manager-1", "Marta", "manager");
const otherManager = new User("manager-2", "Pau", "manager");
const finance = new User("finance-1", "Laia", "finance");
const users = [employee, manager, otherManager, finance];

const date = LocalDate.parse("2026-12-01");
const resolvedDate = LocalDate.parse("2026-12-02");
let nextId = 0;

function makePending(
	requester: User = employee,
	resolverRole: Role = "manager",
): Expense {
	nextId += 1;
	return Expense.createExpense(
		`expense-${nextId}`,
		date,
		"meals",
		"Despesa de prova",
		4500,
		requester,
		resolverRole,
	);
}

function makeApproved(requester: User = employee): Expense {
	nextId += 1;
	return Expense.createApprovedExpense(
		`expense-${nextId}`,
		date,
		"meals",
		"Despesa aprovada automàticament",
		4500,
		requester,
		resolvedDate,
	);
}

function makeAutomaticRejected(requester: User = employee): Expense {
	nextId += 1;
	return Expense.createRejectedExpense(
		`expense-${nextId}`,
		date,
		"meals",
		"Despesa rebutjada automàticament",
		4500,
		requester,
		resolvedDate,
		"No permesa",
	);
}

function approvedBy(
	resolver: User,
	requester: User = employee,
	resolverRole: Role = "manager",
): Expense {
	const expense = makePending(requester, resolverRole);
	expense.approve(resolver, resolvedDate);
	return expense;
}

function rejectedBy(
	resolver: User,
	requester: User = employee,
	resolverRole: Role = "manager",
): Expense {
	const expense = makePending(requester, resolverRole);
	expense.reject(resolver, resolvedDate, "No permesa");
	return expense;
}

function visible(
	expenses: readonly Expense[],
	user: User,
	view: ExpenseView,
): readonly Expense[] {
	return filterExpensesForUser(expenses, user, users, view);
}

describe("expense visibility by user role", () => {
	it("shows finance every expense in every view", () => {
		const pendings = [
			makePending(employee, "manager"),
			makePending(employee, "finance"),
		];
		const approved = [
			approvedBy(manager),
			approvedBy(finance, employee, "manager"),
			makeApproved(),
		];
		const rejected = [
			rejectedBy(manager),
			rejectedBy(finance, employee, "manager"),
			makeAutomaticRejected(),
		];

		expect(
			visible([...pendings, ...approved, ...rejected], finance, "pending"),
		).toEqual(pendings);
		expect(
			visible([...pendings, ...approved, ...rejected], finance, "approved"),
		).toEqual(approved);
		expect(
			visible([...pendings, ...approved, ...rejected], finance, "rejected"),
		).toEqual(rejected);
	});

	it("hides from manager only own expenses requiring or resolved by finance", () => {
		const ownPendingFinance = makePending(manager, "finance");
		const ownPendingManager = makePending(manager, "manager");
		const otherPendingFinance = makePending(employee, "finance");
		expect(
			visible(
				[ownPendingFinance, ownPendingManager, otherPendingFinance],
				manager,
				"pending",
			),
		).toEqual([ownPendingManager, otherPendingFinance]);

		const ownApprovedByFinance = approvedBy(finance, manager, "manager");
		const ownApprovedByManager = approvedBy(otherManager, manager, "manager");
		const ownAutomaticApproval = makeApproved(manager);
		expect(
			visible(
				[ownApprovedByFinance, ownApprovedByManager, ownAutomaticApproval],
				manager,
				"approved",
			),
		).toEqual([ownApprovedByManager, ownAutomaticApproval]);

		const ownRejectedByFinance = rejectedBy(finance, manager, "manager");
		const ownRejectedByManager = rejectedBy(otherManager, manager, "manager");
		const ownAutomaticRejection = makeAutomaticRejected(manager);
		expect(
			visible(
				[ownRejectedByFinance, ownRejectedByManager, ownAutomaticRejection],
				manager,
				"rejected",
			),
		).toEqual([ownRejectedByManager, ownAutomaticRejection]);
	});

	it("shows employee neither finance/manager requirements nor finance/manager resolutions", () => {
		const pendingManager = makePending(employee, "manager");
		const pendingFinance = makePending(employee, "finance");
		expect(
			visible([pendingManager, pendingFinance], employee, "pending"),
		).toEqual([]);

		const approvedByManager = approvedBy(manager, employee, "manager");
		const approvedByFinance = approvedBy(finance, employee, "manager");
		const automaticApproval = makeApproved(employee);
		expect(
			visible(
				[approvedByManager, approvedByFinance, automaticApproval],
				employee,
				"approved",
			),
		).toEqual([automaticApproval]);

		const rejectedByManager = rejectedBy(manager, employee, "manager");
		const rejectedByFinance = rejectedBy(finance, employee, "manager");
		const automaticRejection = makeAutomaticRejected(employee);
		expect(
			visible(
				[rejectedByManager, rejectedByFinance, automaticRejection],
				employee,
				"rejected",
			),
		).toEqual([automaticRejection]);
	});

	it("filters pending, approved, and rejected separately", () => {
		const pending = makePending();
		const approved = approvedBy(manager);
		const rejected = rejectedBy(manager);
		const all = [pending, approved, rejected];

		expect(visible(all, finance, "pending")).toEqual([pending]);
		expect(visible(all, finance, "approved")).toEqual([approved]);
		expect(visible(all, finance, "rejected")).toEqual([rejected]);
	});
});
