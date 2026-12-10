import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";
import { isLowerRole, type Role } from "@/domain/shared/Role";
import {
	type ExpenseId,
	expenditureId,
	type UserId,
} from "@/domain/value-objects/Identifiers";
import type { LocalDate } from "@/domain/value-objects/Local-date";
import { Money } from "@/domain/value-objects/Money.vo";
import type { User } from "./User";

export type ExpCat = "travel" | "meals" | "equipment" | "training" | "personal";
export const PENDING_VALUE: unique symbol = Symbol("pending");

type ExpStatus = "pending" | "approved" | "rejected";

export class Expense {
	public readonly id: ExpenseId;
	public readonly amount: Money;
	private status: ExpStatus = "pending";
	private resolverId: UserId | "authomatic" | null = null;
	private resolveDate: LocalDate | null = null;
	private _rejectReason: string | null = null;

	private constructor(
		id: string,
		public readonly date: LocalDate,
		public readonly cat: ExpCat,
		public readonly description: string,
		amount: number,
		public readonly requesterId: UserId,
		public readonly resolverRole: Role | null,
	) {
		if (description.trim().length === 0) {
			throw new DomainRuleViolation("The description can't be empty.");
		} else {
			this.id = expenditureId(id);
			this.amount = Money.create(amount);
		}
	}

	static createExpense(
		id: string,
		date: LocalDate,
		cat: ExpCat,
		description: string,
		amount: number,
		requester: User,
		resolverRole: Role,
	): Expense {
		return new Expense(
			id,
			date,
			cat,
			description,
			amount,
			requester.id,
			resolverRole,
		);
	}
	static createApprovedExpense(
		id: string,
		date: LocalDate,
		cat: ExpCat,
		description: string,
		amount: number,
		requester: User,
		currentDate: LocalDate,
	): Expense {
		if (date.isAfter(currentDate)) {
			throw new DomainRuleViolation(
				"The date can't be posterior to current date.",
			);
		} else {
			const exp = new Expense(
				id,
				date,
				cat,
				description,
				amount,
				requester.id,
				null,
			);
			exp.status = "approved";
			exp.resolverId = "authomatic";
			exp.resolveDate = currentDate;
			return exp;
		}
	}
	static createRejectedExpense(
		id: string,
		date: LocalDate,
		cat: ExpCat,
		description: string,
		amount: number,
		requester: User,
		currentDate: LocalDate,
		rejectMessage: string,
	): Expense {
		if (date.isAfter(currentDate)) {
			throw new DomainRuleViolation(
				"The date can't be posterior to current date.",
			);
		} else if (description.trim().length === 0) {
			throw new DomainRuleViolation("The reject message can't be empty.");
		} else {
			const exp = new Expense(
				id,
				date,
				cat,
				description,
				amount,
				requester.id,
				null,
			);
			exp.status = "rejected";
			exp.resolverId = "authomatic";
			exp.resolveDate = currentDate;
			exp._rejectReason = rejectMessage; //"Personal expenditures will be rejected.";
			return exp;
		}
	}

	public isPending(): boolean {
		return this.status === "pending";
	}

	public isResolved(): boolean {
		return this.status === "approved" || this.status === "rejected";
	}

	public get resolvedById(): UserId | "authomatic" | null {
		return this.resolverId;
	}

	public get rejectReason(): string | typeof PENDING_VALUE | null {
		if (this.status === "pending") return PENDING_VALUE;
		else if (this.status === "approved") return null;
		else return this._rejectReason;
	}

	public approve(resolver: User, currentDate: LocalDate) {
		if (this.status !== "pending") {
			throw new DomainRuleViolation(
				`The expenditure is ${this.status}. The status can't be changed.`,
			);
		} else if (resolver.id === this.requesterId) {
			throw new DomainRuleViolation(
				"The requester can't be the resolver of the expenditure.",
			);
		} else if (
			this.resolverRole != null &&
			isLowerRole(resolver.role, this.resolverRole)
		) {
			throw new DomainRuleViolation(
				`The resolver role ${resolver.role} is not enough to resolve the expenditure.`,
			);
		} else {
			this.status = "approved";
			this.resolverId = resolver.id;
			this.resolveDate = currentDate;
		}
	}

	public reject(resolver: User, currentDate: LocalDate, rejectMessage: string) {
		if (rejectMessage.trim().length === 0) {
			throw new DomainRuleViolation("The reject message can't be empty.");
		} else if (this.status !== "pending") {
			throw new DomainRuleViolation(
				`The expenditure is ${this.status}. The status can't be changed.`,
			);
		} else if (resolver.id === this.requesterId) {
			throw new DomainRuleViolation(
				"The requester can't be the resolver of the expenditure.",
			);
		} else if (
			this.resolverRole != null &&
			isLowerRole(resolver.role, this.resolverRole)
		) {
			throw new DomainRuleViolation(
				`The resolver role ${resolver.role} is not enough to resolve the expenditure.`,
			);
		} else {
			this.status = "rejected";
			this.resolverId = resolver.id;
			this.resolveDate = currentDate;
			this._rejectReason = rejectMessage;
		}
	}

	public toString(): string {
		switch (this.status) {
			case "pending":
				return `Expense(id=${this.id}, user=${this.requesterId}, categoria=${this.cat}, description=${this.description}, amount=${this.amount}, status=${this.status}, resolverRole=${this.resolverRole})`;
			case "approved":
				return `Expense(id=${this.id}, user=${this.requesterId}, categoria=${this.cat}, description=${this.description}, amount=${this.amount}, status=${this.status}, resolverRole=${this.resolverRole}, resolver=${this.resolverId}, date=${this.resolveDate})`;
			case "rejected":
				return `Expense(id=${this.id}, user=${this.requesterId}, categoria=${this.cat}, description=${this.description}, amount=${this.amount}, status=${this.status}, resolverRole=${this.resolverRole}, resolver=${this.resolverId}, date=${this.resolveDate}, rejectMessage=${this._rejectReason})`;
		}
	}
}
