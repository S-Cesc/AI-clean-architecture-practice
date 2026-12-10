import { readFile } from "node:fs/promises";
import type { Result } from "@/application/ports/Result";
import { failure, success } from "@/application/ports/Result";
import type { UserRepository } from "@/application/ports/User-repository";
import { User } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import type { UserId } from "@/domain/value-objects/Identifiers";

type UserJson = { id: string; name: string; role: Role };
type UserRepoData = { users?: readonly User[] };

const ROLES = ["employee", "manager", "finance"] as const;

function isRole(value: unknown): value is Role {
	return (
		typeof value === "string" && (ROLES as readonly string[]).includes(value)
	);
}

function parseUserJson(raw: unknown, index: number): User {
	if (typeof raw !== "object" || raw === null) {
		throw new Error(`Invalid user at index ${index}`);
	}
	const { id, name, role } = raw as Record<string, unknown>;
	if (typeof id !== "string" || typeof name !== "string" || !isRole(role)) {
		throw new Error(`Invalid user at index ${index}`);
	}
	return new User(id, name, role);
}

export class InMemoryUsersRepository implements UserRepository {
	private readonly users = new Map<UserId, User>();

	constructor(seed?: UserRepoData) {
		for (const user of seed?.users ?? []) this.users.set(user.id, user);
	}

	async create(value: User): Promise<Result<UserId>> {
		this.users.set(value.id, value);
		return success(value.id);
	}

	async save(value: User): Promise<Result<User>> {
		if (!this.users.has(value.id))
			return failure("User not found in repository");
		this.users.set(value.id, value);
		return success(value);
	}

	async retrieve(id: UserId): Promise<Result<User>> {
		const found = this.users.get(id);
		if (found === undefined) return failure("User not found in repository");
		return success(found);
	}

	async list(): Promise<readonly User[]> {
		return [...this.users.values()];
	}

	static async fromJsonFile(path: string): Promise<InMemoryUsersRepository> {
		const text = await readFile(path, "utf8");
		const parsed: unknown = JSON.parse(text);
		if (!Array.isArray(parsed))
			throw new Error("usuaris JSON must be an array");
		return new InMemoryUsersRepository({ users: parsed.map(parseUserJson) });
	}
}

export type { UserJson };
