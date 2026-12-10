import { describe, expect, it } from "vitest";
import { type ExpCat, Expense, PENDING_VALUE } from "@/domain/entities/Expense";
import { User } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import { expenditureId } from "@/domain/value-objects/Identifiers";
import { LocalDate } from "@/domain/value-objects/Local-date";

/**
 * Unit tests for the Expense entity (src/domain/entities/Expense.ts).
 *
 * - `User` is the real class (`new User(name, role)`, `id` is a generated `UserId`).
 * - `createExpense` leaves `status = "pending"`; auto-approval / personal
 *   rejection in the constructor is NOT implemented (commented out in source).
 * - `rejectReason` is `PENDING_VALUE` (unique symbol) while pending, `null` when
 *   approved, `_rejectReason` when rejected.
 * - `approve` (not `aprove`); `Money` is integer cents; `Money.create` rejects <=0.
 * - Feature scenarios from requirements/expense-approval.feature are marked.
 *
 * NOTE (source quirks documented, not fixed here; Expense.ts not modified):
 * - `approve` line ~81/97: `"The expenditure is ${this.status}..."` uses single
 *   quotes -> literal `${this.status}`; same for `${resolver.role}`.
 * - `createRejectedExpense` validates `description.trim()`, NOT `rejectMessage`.
 */

const requester = new User("u-req", "requester", "employee");
const manager = new User("u-mgr", "manager", "manager");
const finance = new User("u-fin", "finance", "finance");
const employeeResolver = new User("u-emp", "other-employee", "employee");

// `Expense` uses `LocalDate`, not `Date`. `LocalDate.parse("YYYY-MM-DD")`.
const date = LocalDate.parse("2026-01-01");
const later = LocalDate.parse("2026-01-02");
const makePending = (
	cat: ExpCat = "meals",
	amount = 1000,
	resolverRole: Role = "manager",
): Expense =>
	Expense.createExpense(
		"exp-test",
		date,
		cat,
		"despeses de prova",
		amount,
		requester,
		resolverRole,
	);

describe("Expense", () => {
	describe("expenditureId", () => {
		// no UUID requirement now; id is a non-empty string (trimmed); uuid added in app layer
		it("wraps a non-empty string", () => {
			expect(expenditureId("exp-1")).toBe("exp-1");
			expect(expenditureId("  exp-1  ")).toBe("exp-1"); // trimmed
		});
		it("rejects empty / blank ids", () => {
			expect(() => expenditureId("")).toThrow();
			expect(() => expenditureId("   ")).toThrow();
		});
		it("still accepts a uuid string", () => {
			const uuid = "c9a7f5a4-1e4d-4b3a-9d1e-2f6c8a9b0d1e";
			expect(expenditureId(uuid)).toBe(uuid);
		});
	});

	describe("createExpense", () => {
		it("creates a pending expense", () => {
			const e = makePending();
			expect(e.isPending()).toBe(true);
			expect(e.isResolved()).toBe(false);
			expect(e.rejectReason).toBe(PENDING_VALUE);
		});

		it("keeps date, cat, description, requester, resolverRole", () => {
			const e = makePending("travel", 60000, "manager");
			expect(e.date).toEqual(date);
			expect(e.cat).toBe("travel");
			expect(e.description).toBe("despeses de prova");
			expect(e.requesterId).toBe(requester.id);
			expect(e.resolverRole).toBe("manager");
		});

		it.each<ExpCat>(["travel", "meals", "equipment", "training", "personal"])(
			"accepts category %s",
			(cat) => {
				expect(makePending(cat).cat).toBe(cat);
			},
		);

		it("uses the caller-provided id (no longer generated; uuid added in app layer)", () => {
			// `id` is private; observed via toString(). `Expense` no longer uses Uuid.
			expect(makePending().toString()).toContain("id=exp-test"); // id passed by makePending
			// same id -> same toString; different id -> different
			expect(makePending().toString()).toBe(makePending().toString());
			const other = Expense.createExpense(
				"exp-other",
				date,
				"meals",
				"despeses de prova",
				1000,
				requester,
				"manager",
			);
			expect(other.toString()).toContain("id=exp-other");
		});

		it("rejects empty / blank description", () => {
			for (const description of ["", "   ", "\t\n"]) {
				expect(() =>
					Expense.createExpense(
						"exp-empty",
						date,
						"meals",
						description,
						1000,
						requester,
						"manager",
					),
				).toThrow("The description can't be empty.");
			}
		});

		it("does not trim a valid description", () => {
			const e = Expense.createExpense(
				"exp-trim",
				date,
				"meals",
				"  x  ",
				1000,
				requester,
				"manager",
			);
			expect(e.description).toBe("  x  ");
		});

		it("rejects a non-positive amount (Money.create)", () => {
			for (const amount of [0, -1, -100]) {
				expect(() => makePending("meals", amount)).toThrow(
					"The amount must be a positive number (> 0)",
				);
			}
		});

		it("rejects a non-integer amount (Money.create)", () => {
			expect(() => makePending("meals", 1.5)).toThrow(
				"Money must be a whole number in cents",
			);
		});
	});

	// ---- requirements/expense-approval.feature ---------------------------------

	it("[feature] training requires a manager + remains pending", () => {
		// expense-approval.feature "Training requires a manager"
		const e = makePending("training", 60000, "manager");
		expect(e.isPending()).toBe(true); // remains pending
		expect(e.isResolved()).toBe(false);
		expect(e.resolverRole).toBe("manager"); // required role is manager
		// and a lower role cannot approve it:
		expect(() => e.approve(employeeResolver, later)).toThrow();
		expect(e.isPending()).toBe(true);
		// manager can:
		e.approve(manager, later);
		expect(e.isResolved()).toBe(true);
	});

	it("[feature] employee cannot approve their own expense", () => {
		// expense-approval.feature "An employee cannot approve their own expense"
		const e = makePending("meals", 50000, "manager");
		expect(() => e.approve(requester, later)).toThrow(
			"The requester can't be the resolver of the expenditure.",
		);
		expect(e.isPending()).toBe(true); // remains pending
	});

	// FEATURE GAP: `expense-approval.feature` scenario 1, NOT implemented in source.
	it("[feature gap] inexpensive meal is NOT auto-approved by createExpense", () => {
		// feature expects meals 4500 -> approved by system; source leaves `pending`.
		const e = makePending("meals", 4500, "manager");
		expect(e.isPending()).toBe(true);
		expect(e.isResolved()).toBe(false);
	});

	// FEATURE GAP: `expense-approval.feature` scenario 3, NOT implemented in source.
	it("[feature gap] personal expense is NOT auto-rejected by createExpense", () => {
		// feature expects personal 2000 -> rejected by system; source leaves `pending`.
		const e = makePending("personal", 2000, "manager");
		expect(e.isPending()).toBe(true);
		expect(e.isResolved()).toBe(false);
		expect(e.rejectReason).toBe(PENDING_VALUE);
	});

	// ---- createApprovedExpense ---------------------------------------------

	describe("createApprovedExpense", () => {
		it("creates an approved expense resolved by the system", () => {
			const e = Expense.createApprovedExpense(
				"exp-approved",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
			);
			expect(e.isPending()).toBe(false);
			expect(e.isResolved()).toBe(true);
			expect(e.rejectReason).toBeNull();
			expect(e.resolverRole).toBeNull(); // constructor receives null
			expect(e.requesterId).toBe(requester.id);
		});

		it("rejects a date posterior to current date", () => {
			expect(() =>
				Expense.createApprovedExpense(
					"exp-approved",
					later,
					"meals",
					"desc",
					4500,
					requester,
					date,
				),
			).toThrow("The date can't be posterior to current date.");
		});

		it("rejects empty description", () => {
			expect(() =>
				Expense.createApprovedExpense(
					"exp-approved",
					date,
					"meals",
					"  ",
					4500,
					requester,
					later,
				),
			).toThrow("The description can't be empty.");
		});

		it("allows date == currentDate", () => {
			expect(() =>
				Expense.createApprovedExpense(
					"exp-approved",
					date,
					"meals",
					"desc",
					4500,
					requester,
					date,
				),
			).not.toThrow();
		});
	});

	// ---- createRejectedExpense ---------------------------------------------

	describe("createRejectedExpense", () => {
		it("creates a rejected expense with a reason", () => {
			const e = Expense.createRejectedExpense(
				"exp-rejected",
				date,
				"personal",
				"desc",
				2000,
				requester,
				later,
				"Personal expenditures will be rejected.",
			);
			expect(e.isPending()).toBe(false);
			expect(e.isResolved()).toBe(true);
			expect(e.rejectReason).toBe("Personal expenditures will be rejected.");
			expect(e.resolverRole).toBeNull();
		});

		it("rejects a date posterior to current date", () => {
			expect(() =>
				Expense.createRejectedExpense(
					"exp-rejected",
					later,
					"meals",
					"desc",
					4500,
					requester,
					date,
					"no",
				),
			).toThrow("The date can't be posterior to current date.");
		});

		it("checks `description`, NOT `rejectMessage` (source quirk)", () => {
			// empty rejectMessage is NOT rejected...
			const e = Expense.createRejectedExpense(
				"exp-rejected",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
				"",
			);
			expect(e.isResolved()).toBe(true);
			// ...but empty `description` throws `The reject message can't be empty.`
			expect(() =>
				Expense.createRejectedExpense(
					"exp-rejected",
					date,
					"meals",
					"  ",
					4500,
					requester,
					later,
					"x",
				),
			).toThrow("The reject message can't be empty.");
		});
	});

	// ---- approve ---------------------------------------------------------------

	describe("approve", () => {
		it("approves a pending expense by an allowed resolver", () => {
			const e = makePending("meals", 50000, "manager");
			e.approve(manager, later);
			expect(e.isResolved()).toBe(true);
			expect(e.isPending()).toBe(false);
			expect(e.rejectReason).toBeNull();
		});

		it("allows any resolver when resolverRole would not restrict (manager covers)", () => {
			const e = makePending("meals", 50000, "employee"); // resolverRole lower bound
			e.approve(manager, later); // manager > employee
			expect(e.isResolved()).toBe(true);
		});

		it("rejects approval by the requester themselves", () => {
			const e = makePending("meals", 50000, "manager");
			expect(() => e.approve(requester, later)).toThrow(
				"The requester can't be the resolver of the expenditure.",
			);
			expect(e.isPending()).toBe(true);
		});

		it("rejects a resolver with insufficient role", () => {
			const e = makePending("training", 60000, "manager");
			expect(() => e.approve(employeeResolver, later)).toThrow();
			expect(e.isPending()).toBe(true);
		});

		it("rejects a finance-less resolver for finance-required role", () => {
			const e = makePending("equipment", 60000, "finance");
			expect(() => e.approve(manager, later)).toThrow(); // manager < finance
			e.approve(finance, later);
			expect(e.isResolved()).toBe(true);
		});

		it("cannot change status once resolved", () => {
			const e = Expense.createApprovedExpense(
				"exp-approved",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
			);
			expect(() => e.approve(manager, later)).toThrow();
		});

		it("interpolates this.status in error message", () => {
			const e = Expense.createApprovedExpense(
				"exp-approved",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
			);
			expect(() => e.approve(manager, later)).toThrow(
				"The expenditure is approved. The status can't be changed.",
			);
		});
	});

	// ---- reject ----------------------------------------------------------------

	describe("reject", () => {
		it("rejects a pending expense with a non-empty message", () => {
			const e = makePending("meals", 50000, "manager");
			e.reject(finance, later, "No budget");
			expect(e.isPending()).toBe(false);
			expect(e.isResolved()).toBe(true);
			expect(e.rejectReason).toBe("No budget");
		});

		it("rejects empty / blank reject message", () => {
			const e = makePending();
			expect(() => e.reject(manager, later, "   ")).toThrow(
				"The reject message can't be empty.",
			);
			expect(() => e.reject(manager, later, "")).toThrow(
				"The reject message can't be empty.",
			);
			expect(e.isPending()).toBe(true);
		});

		it("checks empty message BEFORE status (source order)", () => {
			const e = Expense.createRejectedExpense(
				"exp-rejected",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
				"no",
			);
			// already rejected, but empty message error wins:
			expect(() => e.reject(manager, later, "   ")).toThrow(
				"The reject message can't be empty.",
			);
		});

		it("requester cannot reject their own expense", () => {
			const e = makePending("meals", 50000, "manager");
			expect(() => e.reject(requester, later, "no")).toThrow(
				"The requester can't be the resolver of the expenditure.",
			);
			expect(e.isPending()).toBe(true);
		});

		it("rejects a resolver with insufficient role", () => {
			const e = makePending("training", 60000, "manager");
			expect(() => e.reject(employeeResolver, later, "no")).toThrow();
			expect(e.isPending()).toBe(true);
		});

		it("cannot reject an already resolved expense", () => {
			const e = Expense.createRejectedExpense(
				"exp-rejected",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
				"no",
			);
			expect(() => e.reject(manager, later, "again")).toThrow();
		});

		it("cannot reject an approved expense", () => {
			const e = Expense.createApprovedExpense(
				"exp-approved",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
			);
			expect(() => e.reject(manager, later, "no")).toThrow();
		});
	});

	// ---- toString --------------------------------------------------------------

	describe("toString", () => {
		it("pending variant", () => {
			const s = makePending().toString();
			expect(s).toContain("Expense(");
			expect(s).toContain("status=pending");
			expect(s).toContain("categoria=meals");
			expect(s).toContain("description=despeses de prova");
			expect(s).toContain("amount=1000");
			expect(s).toContain("resolverRole=manager");
			expect(s).not.toContain("resolver=");
		});

		it("approved variant includes resolver + date", () => {
			const e = Expense.createApprovedExpense(
				"exp-approved",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
			);
			const s = e.toString();
			expect(s).toContain("status=approved");
			expect(s).toContain("resolver=");
			expect(s).toContain("date=");
		});

		it("rejected variant includes rejectMessage", () => {
			const e = Expense.createRejectedExpense(
				"exp-rejected",
				date,
				"meals",
				"desc",
				4500,
				requester,
				later,
				"No budget",
			);
			const s = e.toString();
			expect(s).toContain("status=rejected");
			expect(s).toContain("rejectMessage=No budget");
		});
	});
});
