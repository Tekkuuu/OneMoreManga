<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { ChevronLeft, Lock } from '@lucide/svelte';
	import { Portal, Tooltip } from '@skeletonlabs/skeleton-svelte';
	import { book as bookValidation } from '#lib/shared/validation/index.js';
	import type { UpdateBook } from '#lib/shared/validation/book.js';
	import { formatBoughtAtMonth } from '#lib/shared/validation/book.js';
	import { updateBook } from '#lib/remote/books.remote.js';
	import { getBookStatusText, getReadStatusText } from '#lib/components/book/book-labels.js';
	import { createEnhanceHandler } from '#lib/client/form-handlers.js';
	import { m } from '#lib/paraglide/messages.js';
	import MonthInput from '#lib/components/form/MonthInput.svelte';
	import CurrencyCodeInput from '#lib/components/form/CurrencyCodeInput.svelte';
	import FileAttachment from '#lib/components/form/FileAttachment.svelte';

	let { data } = $props();

	let boughtAtValue = $state(untrack(() => formatBoughtAtMonth(data.bookInfo.boughtAt) ?? ''));
	let coverFileId = $state(untrack(() => data.bookInfo.coverFileId ?? ''));
	let coverImportUrl = $state('');
	let coverImportBusy = $state(false);
	let coverImportError = $state('');

	$effect(() => {
		updateBook.fields.set({
			id: data.bookInfo.id,
			volumeNumber: data.bookInfo.volumeNumber,
			seriesId: data.seriesInfo.id,
			coverFileId: data.bookInfo.coverFileId ?? '',
			isbn: data.bookInfo.isbn ?? '',
			status: data.bookInfo.status,
			readStatus: data.bookInfo.readStatus,
			currencyCode: data.bookInfo.currencyCode ?? '',
			paidPrice: data.bookInfo.paidPrice ?? '',
			originalPrice: data.bookInfo.originalPrice ?? '',
			boughtAt: formatBoughtAtMonth(data.bookInfo.boughtAt) ?? '',
			startedAt: data.bookInfo.startedAt ?? '',
			completedAt: data.bookInfo.completedAt ?? '',
			readCount: data.bookInfo.readCount
		});
	});

	$effect(() => {
		updateBook.fields.boughtAt.set(boughtAtValue);
	});

	$effect(() => {
		updateBook.fields.coverFileId.set(coverFileId);
	});

	const statusValue = $derived(
		updateBook.fields.status.value() ?? bookValidation.bookStatusEnum.options[0]
	);
	const coverPreview = $derived(coverFileId ? `/files/${coverFileId}` : null);

	async function importCoverFromUrl() {
		const url = coverImportUrl.trim();
		if (!url || coverImportBusy) return;
		coverImportBusy = true;
		coverImportError = '';
		try {
			const res = await fetch('/api/files/import', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ kind: 'cover', url })
			});

			const body = (await res.json().catch(() => null)) as {
				id?: unknown;
				message?: unknown;
			} | null;

			if (!res.ok || typeof body?.id !== 'string') {
				coverImportError =
					typeof body?.message === 'string' && body.message
						? body.message
						: m.form_file_upload_error_import();
			} else {
				coverImportUrl = '';
				coverFileId = body.id;
			}
		} catch {
			coverImportError = m.form_file_upload_error_import();
		} finally {
			coverImportBusy = false;
		}
	}

	const handleEnhance = createEnhanceHandler<UpdateBook, void>({
		success: m.dialog_book_edit_success(),
		invalidData: m.dialog_book_edit_invalid_data(),
		error: m.dialog_book_edit_error(),
		reset: false,
		onSuccess: () => {
			void goto(resolve(`series/${data.seriesInfo.id}/${data.bookInfo.id}`));
		}
	});
</script>

<main class="container flex flex-col gap-2 p-2">
	<div class="space-y-1">
		<div class="flex items-center gap-2">
			<a
				href={resolve(`series/${data.seriesInfo.id}/${data.bookInfo.id}`)}
				class="btn preset-tonal btn-sm"
				aria-label={m.common_cancel()}
				title={m.common_cancel()}
			>
				<ChevronLeft class="size-4" />
			</a>
			<h1 class="text-2xl font-bold">{m.dialog_book_edit_title()}</h1>
		</div>
		<p class="truncate text-sm text-surface-500">{data.seriesInfo.title}</p>
	</div>

	<form
		{...updateBook.enhance(handleEnhance)}
		class="grid grid-cols-1 items-start gap-2 lg:grid-cols-[19rem_1fr]"
	>
		<input {...updateBook.fields.id.as('hidden', data.bookInfo.id)} />
		<input {...updateBook.fields.seriesId.as('hidden', data.seriesInfo.id)} />

		<!-- Left sidebar: Cover -->
		<aside class="space-y-2 card preset-filled-surface-100-900 p-2 lg:sticky lg:top-2">
			<h2 class="text-base font-semibold">{m.book_form_step_cover()}</h2>

			<div class="mx-auto w-full max-w-44 lg:max-w-none">
				{#if coverPreview}
					<img
						src={coverPreview}
						alt={m.form_file_upload_preview_alt()}
						class="aspect-2/3 w-full rounded object-cover shadow-md"
					/>
				{:else}
					<div
						class="flex aspect-2/3 w-full items-center justify-center rounded border border-dashed border-surface-400-600 bg-surface-200-800/50 p-4 text-center text-sm text-surface-500"
					>
						{m.book_form_review_no_cover()}
					</div>
				{/if}
			</div>

			<div class="space-y-2">
				<FileAttachment kind="cover" bind:value={coverFileId} />
				<input {...updateBook.fields.coverFileId.as('hidden', coverFileId)} />
				{#each updateBook.fields.coverFileId.issues() ?? [] as issue (issue.message)}
					<p class="text-sm text-error-500">{issue.message}</p>
				{/each}

				<div class="flex items-center gap-2">
					<span class="text-xs opacity-70">{m.form_file_upload_or_url()}</span>
				</div>
				<div class="flex gap-2">
					<input
						class="input-sm input"
						type="url"
						bind:value={coverImportUrl}
						placeholder={m.form_file_upload_url_placeholder()}
						disabled={coverImportBusy}
					/>
					<button
						type="button"
						class="btn shrink-0 preset-tonal-secondary btn-sm"
						onclick={importCoverFromUrl}
						disabled={coverImportBusy || !coverImportUrl.trim()}
					>
						{m.form_file_upload_fetch()}
					</button>
				</div>
				{#if coverImportError}
					<p class="text-sm text-error-500" role="alert">{coverImportError}</p>
				{/if}
			</div>
		</aside>

		<!-- Right column: Form sections -->
		<div class="space-y-2">
			<!-- Details -->
			<section class="space-y-2 card preset-filled-surface-100-900 p-2">
				<h2 class="text-base font-semibold">{m.book_form_step_details()}</h2>
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<label class="label">
						<span class="label-text">{m.form_book_cu_volume_label()}</span>
						<input
							class="input"
							placeholder={m.form_book_cu_volume_placeholder()}
							{...updateBook.fields.volumeNumber.as('number')}
						/>
						{#each updateBook.fields.volumeNumber.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_isbn_label()}</span>
						<input
							class="input"
							placeholder={m.form_book_cu_isbn_placeholder()}
							{...updateBook.fields.isbn.as('text')}
						/>
						{#each updateBook.fields.isbn.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_status_label()}</span>
						<select class="select" {...updateBook.fields.status.as('select')}>
							{#each bookValidation.bookStatusEnum.options as opt (opt)}
								<option value={opt}>{getBookStatusText(opt)}</option>
							{/each}
						</select>
						{#each updateBook.fields.status.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_readstatus_label()}</span>
						<select class="select" {...updateBook.fields.readStatus.as('select')}>
							{#each bookValidation.readStatusEnum.options as opt (opt)}
								<option value={opt} disabled={statusValue !== 'Owned' && opt !== 'Not Read'}>
									{getReadStatusText(opt)}
								</option>
							{/each}
						</select>
						{#each updateBook.fields.readStatus.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>
				</div>
			</section>

			<!-- Purchase -->
			<section class="space-y-2 card preset-filled-surface-100-900 p-2">
				<h2 class="text-base font-semibold">{m.book_form_step_purchase()}</h2>
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<label class="label">
						<span class="label-text">{m.form_book_cu_paid_label()}</span>
						<input
							class="input"
							inputmode="decimal"
							step="0.01"
							{...updateBook.fields.paidPrice.as('text')}
							placeholder={m.form_book_cu_paid_placeholder()}
						/>
						{#each updateBook.fields.paidPrice.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_original_label()}</span>
						<input
							class="input"
							inputmode="decimal"
							step="0.01"
							{...updateBook.fields.originalPrice.as('text')}
							placeholder={m.form_book_cu_original_placeholder()}
						/>
						{#each updateBook.fields.originalPrice.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<div class={[data.bookOrder && 'grid grid-cols-[auto_1fr] gap-2']}>
						{#if data.bookOrder}
							<Tooltip>
								<div class="flex flex-col justify-end">
									<Tooltip.Trigger
										type="button"
										class="btn aspect-square preset-tonal"
										aria-label={m.common_currency_locked_aria()}
									>
										<Lock class="size-4" />
									</Tooltip.Trigger>
								</div>
								<Portal>
									<Tooltip.Positioner>
										<Tooltip.Content
											class="z-100 max-w-60 card border border-surface-200-800 preset-filled-surface-50-950 p-2 text-sm shadow-xl"
										>
											{m.form_book_cu_currency_locked_tooltip()}
										</Tooltip.Content>
									</Tooltip.Positioner>
								</Portal>
							</Tooltip>
						{/if}
						<CurrencyCodeInput
							disabled={data.bookOrder !== null}
							bind:selected={
								() => updateBook.fields.currencyCode.value() || null,
								(v) => updateBook.fields.currencyCode.set(v ?? undefined)
							}
						/>
						<input
							{...updateBook.fields.currencyCode.as(
								'hidden',
								updateBook.fields.currencyCode.value() ?? ''
							)}
						/>
						{#each updateBook.fields.currencyCode.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</div>

					<label class="label">
						<span class="label-text">{m.form_book_cu_boughtat_label()}</span>
						<MonthInput bind:value={boughtAtValue} id="update-book-boughtAt" />
						<input {...updateBook.fields.boughtAt.as('hidden', boughtAtValue)} />
						{#if data.bookOrder}
							<span class="text-xs text-surface-500">{m.form_book_cu_boughtat_help()}</span>
						{/if}
						{#each updateBook.fields.boughtAt.issues() ?? [] as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>
				</div>
			</section>

			<!-- Reading progress (only for Owned books) -->
			{#if statusValue === 'Owned'}
				<section class="space-y-2 card preset-filled-surface-100-900 p-2">
					<h2 class="text-base font-semibold">{m.book_progress_section_title()}</h2>
					<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
						<label class="label">
							<span class="label-text">{m.form_book_cu_startedat_label()}</span>
							<input class="input" {...updateBook.fields.startedAt.as('date')} />
							{#each updateBook.fields.startedAt.issues() ?? [] as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>

						<label class="label">
							<span class="label-text">{m.form_book_cu_completedat_label()}</span>
							<input class="input" {...updateBook.fields.completedAt.as('date')} />
							{#each updateBook.fields.completedAt.issues() ?? [] as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>

						<label class="label">
							<span class="label-text">{m.form_book_cu_readcount_label()}</span>
							<input
								class="input"
								{...updateBook.fields.readCount.as('number')}
								placeholder={m.form_book_cu_readcount_placeholder()}
							/>
							{#each updateBook.fields.readCount.issues() ?? [] as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>
					</div>
				</section>
			{/if}

			<div class="flex items-center justify-end gap-2">
				<a
					href={resolve(`series/${data.seriesInfo.id}/${data.bookInfo.id}`)}
					class="btn preset-tonal"
				>
					{m.common_cancel()}
				</a>
				<button type="submit" class="btn preset-filled">
					{m.dialog_book_edit_submit()}
				</button>
			</div>
		</div>
	</form>
</main>
