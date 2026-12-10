import type { User } from "@/domain/entities/User";
import type { UserId } from "@/domain/value-objects/Identifiers";
import type { Persistence } from "./Persistence";
import type { Result } from "./Result";

export interface UserRepository extends Persistence<User, UserId> {
	create: (value: User) => Promise<Result<UserId>>;
	retrieve: (id: UserId) => Promise<Result<User>>;
}
