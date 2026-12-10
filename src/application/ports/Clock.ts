import type { LocalDate } from "@/domain/value-objects/Local-date";

export interface Clock {
	today(): LocalDate;
}
