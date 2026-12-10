import { randomUUID } from "node:crypto";
import type { Brand } from "@/domain/shared/Brand";
import { DomainRuleViolation } from "@/domain/shared/Domain-rule-violation";

// 1. Tipus base genèric per a qualsevol UUID del domini
export type Uuid<B extends string> = Brand<string, B>;

const UUID_REGEX =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 2. Fàbrica genèrica reutilitzable
export function createUuidFactory<T extends Uuid<string>>(entityName: string) {
	return {
		create(): T {
			return randomUUID() as T;
		},
		fromString(value: string): T {
			if (!UUID_REGEX.test(value)) {
				throw new DomainRuleViolation(
					` ${entityName} no permet el valor <${value}>`,
				);
			}
			return value as T;
		},
	};
}
