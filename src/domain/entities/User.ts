import type { Role } from "@/domain/shared/Role";
import { type UserId, userId } from "@/domain/value-objects/Identifiers";

export type { UserId } from "@/domain/value-objects/Identifiers";

export class User {
	public readonly id: UserId;

	constructor(
		id: string,
		public readonly name: string,
		public readonly role: Role,
	) {
		this.id = userId(id);
	}
}
