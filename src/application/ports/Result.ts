export type Failure<E = string> = {
	ok: false;
	reason: E;
	cause?: Failure<E>; // recursive chain; exactOptional ok
};

export type Result<T, E = string> = { ok: true; value: T } | Failure<E>;

export function failure<E>(reason: E): Failure<E>;
export function failure<E>(reason: E, cause: Failure<E>): Failure<E>;
export function failure<E>(reason: E, cause?: Failure<E>): Failure<E> {
	return cause === undefined
		? { ok: false, reason }
		: { ok: false, reason, cause };
}

export function success<T>(value: T): Result<T, never> {
	return { ok: true, value };
}

export function formatFailure<E>(f: Failure<E>): string {
	const causeStr = f.cause ? `\n  Caused by: ${formatFailure(f.cause)}` : "";
	return `Failure: ${String(f.reason)}${causeStr}`;
}
