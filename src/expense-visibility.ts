import type { Expense } from "@/domain/entities/Expense";
import type { User } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import { isLowerRole } from "@/domain/shared/Role";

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
): Role | null | undefined {
	if (!expense.isResolved() || expense.resolvedById === null) return null;
	if (expense.resolvedById === "authomatic") return null;
	const resolvedBy = expense.resolvedById;
	return users.find((candidate) => candidate.id === resolvedBy)?.role;
}

function canViewExpense(
	expense: Expense,
	user: User,
	users: readonly User[],
): boolean {
	if (user.id === expense.requesterId) return true;
	if (user.role === "finance") return true;

	if (
		!expense.isResolved() ||
		expense.resolvedById === null ||
		expense.resolvedById === "authomatic"
	) {
		return (
			expense.resolverRole === null ||
			!isLowerRole(user.role, expense.resolverRole)
		);
	}

	const theEffectiveResolverRole = effectiveResolverRole(expense, users);
	return (
		theEffectiveResolverRole === undefined ||
		theEffectiveResolverRole == null ||
		!isLowerRole(user.role, theEffectiveResolverRole)
	);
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
