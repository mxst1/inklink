// Saves changes one at a time and in order, so an undo can't overtake the
// stroke it undoes. If saving fails it waits and tries the same change again.
export function createSaveQueue(run, onStatus, wait = 3000) {
	const jobs = [];
	let busy = false;
	let stopped = false;
	let timer;

	async function work() {
		if (busy || stopped) return;
		busy = true;
		clearTimeout(timer);
		while (jobs.length && !stopped) {
			onStatus("saving");
			try {
				await run(jobs[0]);
				jobs.shift();
			} catch (error) {
				console.warn("InkLink could not save:", error.message);
				onStatus("offline");
				timer = setTimeout(work, wait);
				busy = false;
				return;
			}
		}
		busy = false;
		if (!stopped) onStatus("saved");
	}

	return {
		add(job) {
			jobs.push(job);
			work();
		},
		retry: work,
		pending: () => jobs.length,
		// Finishes what is waiting, but stops retrying if that fails.
		async close() {
			clearTimeout(timer);
			if (!busy) await work();
			clearTimeout(timer);
		},
	};
}
