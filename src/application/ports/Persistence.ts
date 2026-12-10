import type { Result } from "./Result";

export interface Persistence<T extends { id: ID }, ID = string> {
	create: (value: T) => Promise<Result<ID>>;
	save: (value: T) => Promise<Result<T>>;
	retrieve: (id: ID) => Promise<Result<T>>;
}
