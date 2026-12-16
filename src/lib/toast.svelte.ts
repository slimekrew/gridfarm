import { untrack } from 'svelte';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
	id: number;
	kind: ToastKind;
	message: string;
	duration: number;
}

/** Module-level toast queue shared by every route. */
export const toastState = $state<{ items: ToastItem[] }>({ items: [] });

let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export function dismissToast(id: number): void {
	untrack(() => {
		const timer = timers.get(id);
		if (timer) {
			clearTimeout(timer);
			timers.delete(id);
		}
		const index = toastState.items.findIndex((t) => t.id === id);
		if (index >= 0) toastState.items.splice(index, 1);
	});
}

export function toast(kind: ToastKind, message: string, duration = 4500): number {
	// untrack keeps callers (usually $effects reacting to form results) from
	// subscribing to the toast queue and re-firing themselves forever.
	return untrack(() => {
		// Identical messages refresh in place instead of stacking.
		for (const existing of toastState.items) {
			if (existing.kind === kind && existing.message === message) {
				const timer = timers.get(existing.id);
				if (timer) {
					clearTimeout(timer);
					timers.delete(existing.id);
				}
				const index = toastState.items.findIndex((t) => t.id === existing.id);
				if (index >= 0) toastState.items.splice(index, 1);
				break;
			}
		}
		const id = nextId++;
		toastState.items.push({ id, kind, message, duration });
		timers.set(
			id,
			setTimeout(() => dismissToast(id), duration)
		);
		return id;
	});
}
