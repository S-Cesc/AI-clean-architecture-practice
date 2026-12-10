import type { Expense } from "@/domain/entities/Expense";
import type { User } from "@/domain/entities/User";
import { isLowerRole, type Role } from "@/domain/shared/Role";

export type ExpenseView = "pending" | "approved" | "rejected";

function hasRequestedView(expense: Expense, view: ExpenseView): boolean {
	if (view === "pending") return expense.isPending();
	if (view === "approved")
		return expense.isResolved() && expense.rejectReason === null;
	return expense.isResolved() && expense.rejectReason !== null;
}

function effectiveResolverRole(
	expense: Expense,
	users: readonly User[],
): Role | undefined {
	if (
		expense.isPending() ||
		expense.resolvedById === undefined ||
		expense.resolvedById === null
	)
		return undefined;

	if (expense.resolvedById === "authomatic") return undefined;
	const resolvedBy = expense.resolvedById;
	return users.find((resolver) => resolver.id === resolvedBy)?.role;
}

function canViewExpense(
	expense: Expense,
	user: User,
	users: readonly User[],
): boolean {
	if (expense.requesterId === user.id) return true;
	if (user.role === "finance") return true;
	if (expense.resolverRole === null) return true; //No s'ha de donar
	if (expense.isPending()) {
		return !isLowerRole(user.role, expense.resolverRole);
	} else {
		const theEffectiveResolverRole = effectiveResolverRole(expense, users);
		if (theEffectiveResolverRole === undefined) return true;
		return (
			!isLowerRole(user.role, expense.resolverRole) &&
			!isLowerRole(user.role, theEffectiveResolverRole)
		);
	}
}

export function filterExpensesForUser(
	expenses: readonly Expense[],
	user: User,
	users: readonly User[],
	view: ExpenseView,
): readonly Expense[] {
	return expenses.filter(
		(expense) =>
			hasRequestedView(expense, view) && canViewExpense(expense, user, users),
	);
}
