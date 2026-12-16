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

export function dismissToast(id: number): void {
	const index = toastState.items.findIndex((t) => t.id === id);
	if (index >= 0) toastState.items.splice(index, 1);
}

export function toast(kind: ToastKind, message: string, duration = 4500): number {
	const id = nextId++;
	toastState.items.push({ id, kind, message, duration });
	// Timer guarantees dismissal even when animations are disabled.
	setTimeout(() => dismissToast(id), duration);
	return id;
}
