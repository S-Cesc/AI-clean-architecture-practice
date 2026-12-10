import { randomUUID } from "node:crypto";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import type { Clock } from "@/application/ports/Clock";
import type { Result } from "@/application/ports/Result";
import { formatFailure } from "@/application/ports/Result";
import { ResolveExpense } from "@/application/use-cases/Resolve-expense";
import { SubmitExpense } from "@/application/use-cases/Submit_expense";
import {
	type ExpCat,
	type Expense,
	PENDING_VALUE,
} from "@/domain/entities/Expense";
import type { User } from "@/domain/entities/User";
import type { IdGenerator } from "@/domain/value-objects/Identifiers";
import { LocalDate } from "@/domain/value-objects/Local-date";
import { Money } from "@/domain/value-objects/Money.vo";
import { type ExpenseView, filterExpensesForUser } from "@/expense-visibility";
import { InMemoryExpensesRepository } from "@/infraestructure/adapters/in-memory-expenses-repository";
import { InMemoryUsersRepository } from "@/infraestructure/adapters/in-memory-users-repository";

const CATS = [
	"travel",
	"meals",
	"equipment",
	"training",
	"personal",
] as const satisfies readonly ExpCat[];

type Option<T extends string> = { value: T; label: string };

async function ask(
	rl: readline.Interface,
	prompt: string,
	fallback = "",
): Promise<string> {
	const answer = (await rl.question(prompt)).trim();
	return answer === "" ? fallback : answer;
}

async function choose<T extends string>(
	rl: readline.Interface,
	prompt: string,
	options: readonly Option<T>[],
): Promise<T> {
	console.log(prompt);
	options.forEach((option, index) => {
		console.log(`  ${index + 1}) ${option.label}`);
	});
	const answer = await rl.question("Tria una opció: ");
	const index = Number(answer.trim()) - 1;
	const picked = options[index]; // `noUncheckedIndexedAccess`
	if (picked === undefined) throw new Error("Opció no vàlida");
	return picked.value;
}

function printResult(prefix: string, result: Result<unknown>): void {
	if (result.ok) console.log(`${prefix}: OK`);
	else console.log(`${prefix}: ${formatFailure(result)}`);
}

function printUser(user: User): void {
	console.log(`${user.name} [${user.role}] id=${user.id}`);
}

function printExpense(expense: Expense, index?: number): void {
	const prefix = index === undefined ? "-" : `${index + 1})`;
	console.log(`${prefix} id=${expense.id}`);
	console.log(
		`   ${expense.date.toString()} | ${expense.cat} | ${expense.description}`,
	);
	console.log(
		`   ${Money.toString(expense.amount)} | requesterId=${expense.requesterId} resolverRole=${expense.resolverRole ?? "null"}`,
	);
	const rejectReason = expense.rejectReason;
	if (rejectReason !== null && rejectReason !== PENDING_VALUE) {
		console.log(
		`	Reason: ${rejectReason}`,
	);
	}
}

async function submitExpense(
	rl: readline.Interface,
	submit: SubmitExpense,
	user: User,
): Promise<void> {
	const dateInput = await ask(
		rl,
		"Data (YYYY-MM-DD) [avui]: ",
		LocalDate.fromDate(new Date()).toString(),
	);
	let date: LocalDate;
	try {
		date = LocalDate.parse(dateInput);
	} catch {
		console.log("Data no vàlida.");
		return;
	}

	const cat = await choose(
		rl,
		"Categoria:",
		CATS.map((value) => ({ value, label: value })),
	);
	const description = await ask(rl, "Descripció: ");
	if (description === "") {
		console.log("Descripció no pot estar buida.");
		return;
	}

	const amountInput = await ask(rl, "Import en euros: ", "0");
	const amount = Number(amountInput.replace(",", "."));
	if (!Number.isFinite(amount) || amount <= 0) {
		console.log("Import no vàlid.");
		return;
	}

	try {
		const result = await submit.execute({
			date,
			cat,
			description,
			amount,
			requesterId: user.id,
		});
		if (result.ok) printResult("Despesa enviada", result);
		else printResult("No s'ha pogut enviar la despesa", result);
	} catch (error) {
		console.log(
			"No s'ha pogut enviar la despesa:",
			error instanceof Error ? error.message : error,
		);
	}
}

async function listExpenses(
	expenseRepo: InMemoryExpensesRepository,
	user: User,
	users: readonly User[],
	view: ExpenseView,
): Promise<void> {
	const expenses = filterExpensesForUser(
		await expenseRepo.list(),
		user,
		users,
		view,
	);
	const titles: Record<ExpenseView, string> = {
		pending: "Despeses pendents d'aprovació",
		approved: "Despeses aprovades",
		rejected: "Despeses rebutjades",
	};

	console.log(titles[view]);
	if (expenses.length === 0) {
		console.log("No hi ha despeses per mostrar.");
		return;
	}

	for (const [index, expense] of expenses.entries()) {
		printExpense(expense, index);
	}
}

async function resolveExpense(
	rl: readline.Interface,
	expenseRepo: InMemoryExpensesRepository,
	resolve: ResolveExpense,
	user: User,
	users: readonly User[],
): Promise<void> {
	const pending = filterExpensesForUser(
		await expenseRepo.list(),
		user,
		users,
		"pending",
	);

	if (pending.length === 0) {
		console.log("No hi ha despeses pendents.");
		return;
	}

	console.log("Despeses pendents:");
	for (const [index, expense] of pending.entries())
		printExpense(expense, index);

	const chosenAnswer = await rl.question(
		"Tria una despesa (número) [buida = finalitzar]: ",
	);
	if (chosenAnswer.trim() === "") return;
	const chosenIndex = Number(chosenAnswer.trim()) - 1;
	const expense = pending[chosenIndex];
	if (expense === undefined) {
		console.log("Opció no vàlida.");
		return;
	}

	const action = await choose(rl, "Acció:", [
		{ value: "approve", label: "Approve" },
		{ value: "reject", label: "Reject" },
		{ value: "back", label: "Tornar" },
	] as const);
	if (action === "back") return;

	try {
		if (action === "approve") {
			const approve = resolve.createApproveExpense();
			const result = await approve.execute({
				id: expense.id,
				resolverId: user.id,
			});
			printResult("Despesa aprovada", result);
		} else {
			const reason = await ask(rl, "Motiu de rebuig: ");
			if (reason === "") {
				console.log("Cal un motiu.");
				return;
			}
			const reject = resolve.createRejectExpense();
			const result = await reject.execute({
				id: expense.id,
				resolverId: user.id,
				reason,
			});
			printResult("Despesa rebutjada", result);
		}
	} catch (error) {
		console.log(
			"No s'ha pogut resoldre la despesa:",
			error instanceof Error ? error.message : error,
		);
	}
}

async function main(): Promise<void> {
	const jsonPath = fileURLToPath(
		new URL("./infraestructure/persistence/usuaris.json", import.meta.url),
	);

	const userRepo = await InMemoryUsersRepository.fromJsonFile(jsonPath);
	const expenseRepo = new InMemoryExpensesRepository();

	const clock: Clock = { today: () => LocalDate.fromDate(new Date()) };
	const idGen: IdGenerator = { generateNewId: async () => randomUUID() };

	const submit = new SubmitExpense(expenseRepo, userRepo, clock, idGen);
	const resolve = new ResolveExpense(expenseRepo, userRepo, clock);

	const rl = readline.createInterface({
		input: process.stdin,
		output: process.stdout,
	});

	try {
		const users = await userRepo.list();
		if (users.length === 0) throw new Error("No hi ha usuaris.");

		let running = true;
		while (running) {
			console.log("\n=== Despeses ===");
			const selected = await choose<string>(rl, "Qui ets?", [
				...users.map((user) => ({
					value: user.id,
					label: `${user.name} (${user.role})`,
				})),
				{ value: "__quit__", label: "Sortir" },
			]);

			if (selected === "__quit__") break;
			const user = users.find((candidate) => candidate.id === selected);
			if (user === undefined) continue;

			console.log("\nUsuari:");
			printUser(user);

			let inner = true;
			while (inner) {
				const action = await choose(rl, `\n${user.name}, Què vols fer?`, [
					{ value: "submit", label: "Introduir una despesa" },
					{
						value: "view-pending",
						label: "Veure despeses pendents d'aprovació",
					},
					{ value: "view-approved", label: "Veure despeses aprovades" },
					{ value: "view-rejected", label: "Veure despeses rebutjades" },
					{ value: "resolve", label: "Resoldre una despesa pendent" },
					{ value: "back", label: "Tornar (canviar d'usuari)" },
					{ value: "quit", label: "Sortir" },
				] as const);

				if (action === "submit") await submitExpense(rl, submit, user);
				else if (action === "view-pending")
					await listExpenses(expenseRepo, user, users, "pending");
				else if (action === "view-approved")
					await listExpenses(expenseRepo, user, users, "approved");
				else if (action === "view-rejected")
					await listExpenses(expenseRepo, user, users, "rejected");
				else if (action === "resolve")
					await resolveExpense(rl, expenseRepo, resolve, user, users);
				else if (action === "back") inner = false;
				else if (action === "quit") {
					inner = false;
					running = false;
				}
			}
		}
	} finally {
		rl.close();
	}
}

await main();
