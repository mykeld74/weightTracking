/**
 * Last-good values for page data, so a page can show the previous result while
 * the fresh one is still in flight. Every key has the form `<name>:<userId>`,
 * sometimes followed by more parts.
 *
 * The tracking histories are also saved on the device so they survive a reload.
 * Everything else stays in memory. `clearCache` must run whenever someone ends
 * up signed out.
 */
const cache = new Map<string, unknown>();

const storagePrefix = 'bl-cache:';
const persisted = /^(composition|measurements|glp1):/;

// Storage can be missing (SSR), blocked or full; the app works without it.
function withStorage<T>(run: (storage: Storage) => T): T | undefined {
	try {
		return typeof localStorage === 'undefined' ? undefined : run(localStorage);
	} catch {
		return undefined;
	}
}

function removeSaved(shouldRemove: (key: string) => boolean): void {
	withStorage((storage) => {
		for (const name of Object.keys(storage)) {
			if (name.startsWith(storagePrefix) && shouldRemove(name.slice(storagePrefix.length))) {
				storage.removeItem(name);
			}
		}
	});
}

export function getCached<T>(key: string): T | undefined {
	if (!cache.has(key) && persisted.test(key)) {
		const saved = withStorage((storage) => storage.getItem(storagePrefix + key));
		if (saved) {
			try {
				cache.set(key, JSON.parse(saved));
			} catch {
				removeSaved((other) => other === key);
			}
		}
	}
	return cache.get(key) as T | undefined;
}

export function setCached<T>(key: string, value: T): void {
	cache.set(key, value);
	if (persisted.test(key)) {
		withStorage((storage) => storage.setItem(storagePrefix + key, JSON.stringify(value)));
	}
}

export function clearCache(): void {
	cache.clear();
	removeSaved(() => true);
}

/**
 * Drop anything belonging to a different account, so one person's entries are
 * never kept or shown once someone else signs in on the same device.
 */
export function syncCacheOwner(userId: string): void {
	const isOthers = (key: string) => key.split(':')[1] !== userId;
	for (const key of cache.keys()) {
		if (isOthers(key)) cache.delete(key);
	}
	removeSaved(isOthers);
}
