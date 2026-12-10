// 1. Define the allowed values
export type Role = "employee" | "manager" | "finance";

// 2. Define the order using numeric ranks (smaller number = lower rank)
const ROLE_ORDER: Record<Role, number> = {
	employee: 0,
	manager: 1,
	finance: 2,
};

// 3. Helper function for comparison
export function isLowerRole(a: Role, b: Role): boolean {
	return ROLE_ORDER[a] < ROLE_ORDER[b];
}
