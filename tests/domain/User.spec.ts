import { describe, expect, it } from "vitest";
import { User, type UserId } from "@/domain/entities/User";
import type { Role } from "@/domain/shared/Role";
import { userId } from "@/domain/value-objects/Identifiers";

describe("User", () => {
	it("constructs with id, name, role", () => {
		const u = new User("u-1", "requester", "employee");
		expect(u.name).toBe("requester");
		expect(u.role).toBe("employee");
		expect(u.id).toBe("u-1"); // id: string -> UserId
	});

	it.each<Role>(["employee", "manager", "finance"])(
		"accepts role %s",
		(role) => {
			expect(new User("u", "n", role).role).toBe(role);
		},
	);

	it("converts the id string via `userId` (trims whitespace)", () => {
		expect(new User("  u-1  ", "n", "employee").id).toBe("u-1");
	});

	it("rejects an empty / blank id", () => {
		expect(() => new User("", "n", "employee")).toThrow(); // userId -> DomainRuleViolation
		expect(() => new User("   ", "n", "employee")).toThrow();
	});

	it("keeps a UUID id as-is (no UUID requirement, no generation here; uuid added in app layer)", () => {
		const uuid = "c9a7f5a4-1e4d-4b3a-9d1e-2f6c8a9b0d1e";
		expect(new User(uuid, "n", "employee").id).toBe(uuid);
		// non-UUID strings are accepted too
		expect(new User("not-a-uuid", "n", "employee").id).toBe("not-a-uuid");
	});

	it("`id`, `name`, `role` are readonly", () => {
		const u = new User("u-1", "n", "employee");
		const id: UserId = u.id; // type is UserId, not plain string
		expect(id).toBe("u-1");
		expect(userId("u-1")).toBe(u.id); // same branded value
	});

	it("`requester` identity is by `id`, not name", () => {
		const a = new User("u-1", "A", "employee");
		const b = new User("u-1", "B", "manager");
		expect(a.id).toBe(b.id); // same id...
		expect(a.name).not.toBe(b.name); // ...different name; `User` has no equality method
	});
});
