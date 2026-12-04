<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { format } from 'date-fns';
	import InfoDialog from '#lib/components/ui/InfoDialog.svelte';
	import { createRemoteActionHandler } from '#lib/client/form-handlers.js';
	import { toaster } from '#lib/client/toaster.js';
	import { m } from '#lib/paraglide/messages.js';
	import { updateBookProgress, updateBookReadStatus } from '#lib/remote/books.remote.js';
	import {
		getRandomBookToRead,
		scheduleReading,
		type RandomReadSuggestion
	} from '#lib/remote/reading-plan.remote.js';

	type Props = {
		buttonClass?: string;
	};

	let { buttonClass = 'btn preset-filled-primary-500' }: Props = $props();

	let randomReadSuggestion: RandomReadSuggestion = $state(null);
	let pickingRandom = $state(false);

	async function pickRandomBook() {
		if (pickingRandom) return;
		pickingRandom = true;
		try {
			randomReadSuggestion = await getRandomBookToRead();

			if (!randomReadSuggestion) {
				toaster.warning({
					title: m.dashboard_widget_readprogress_random_empty(),
					closable: true
				});
			}
		} catch (err) {
			console.error('[remote] error', err);
			toaster.error({
				title: m.toast_title_error(),
				description: m.toast_description_error(),
				closable: true
			});
		} finally {
			pickingRandom = false;
		}
	}

	function confirmRandomRead() {
		if (randomReadSuggestion === null) {
			return;
		}

		const { bookId } = randomReadSuggestion;
		randomReadSuggestion = null;
		const today = format(new Date(), 'yyyy-MM-dd');
		void createRemoteActionHandler({
			success: m.dashboard_widget_readprogress_random_success(),
			error: m.dashboard_widget_readprogress_random_error(),
			run: () =>
				Promise.all([
					scheduleReading({
						bookId,
						plannedDate: today
					}),
					updateBookReadStatus({ id: bookId, readStatus: 'Reading' }),
					updateBookProgress({ id: bookId, startedAt: today })
				]),
			onSuccess: () => refreshAll()
		})();
	}
</script>

<button type="button" class={buttonClass} disabled={pickingRandom} onclick={pickRandomBook}>
	{m.dashboard_widget_readprogress_random_button()}
</button>

<InfoDialog
	open={randomReadSuggestion !== null}
	title={m.dashboard_widget_readprogress_random_title()}
	message={randomReadSuggestion
		? m.dashboard_widget_readprogress_random_message({
				title: randomReadSuggestion.seriesTitle,
				volumeNumber: randomReadSuggestion.volumeNumber
			})
		: ''}
	confirmLabel={m.dashboard_widget_readprogress_random_confirm()}
	onOpenChange={(event) => {
		if (!event.open) randomReadSuggestion = null;
	}}
	onConfirm={confirmRandomRead}
/>
