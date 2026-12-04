<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { ChevronLeft } from '@lucide/svelte';
	import { book } from '#lib/shared/validation/index.js';
	import type { CreateBook } from '#lib/shared/validation/book.js';
	import { createBook } from '#lib/remote/books.remote.js';
	import { getBookStatusText, getReadStatusText } from '#lib/components/book/book-labels.js';
	import { createEnhanceHandler } from '#lib/client/form-handlers.js';
	import { m } from '#lib/paraglide/messages.js';
	import MonthInput from '#lib/components/form/MonthInput.svelte';
	import CurrencyCodeInput from '#lib/components/form/CurrencyCodeInput.svelte';
	import FileAttachment from '#lib/components/form/FileAttachment.svelte';
	import { onMount } from 'svelte';

	let { data } = $props();

	let boughtAtValue = $state('');
	let coverFileId = $state('');
	let coverImportUrl = $state('');
	let coverImportBusy = $state(false);
	let coverImportError = $state('');

	$effect(() => {
		createBook.fields.boughtAt.set(boughtAtValue);
	});

	$effect(() => {
		createBook.fields.coverFileId.set(coverFileId);
	});

	const statusValue = $derived(createBook.fields.status.value() ?? book.bookStatusEnum.options[0]);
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

	const handleEnhance = createEnhanceHandler<CreateBook, void>({
		success: m.dialog_book_add_success(),
		invalidData: m.dialog_book_add_invalid_data(),
		error: m.dialog_book_add_error(),
		onSuccess: () => {
			void goto(resolve(`series/${data.seriesInfo.id}`));
		}
	});

	onMount(() => {
		if (data.nextVolume) {
			createBook.fields.volumeNumber.set(data.nextVolume.volumeNumber);
			createBook.fields.isbn.set(data.nextVolume.isbn ?? undefined);
			createBook.fields.paidPrice.set(data.nextVolume.paidPrice ?? undefined);
			createBook.fields.originalPrice.set(data.nextVolume.originalPrice ?? undefined);
			createBook.fields.currencyCode.set(data.nextVolume.currencyCode ?? undefined);
		} else {
			createBook.fields.volumeNumber.set(1);
			createBook.fields.isbn.set(undefined);
			createBook.fields.paidPrice.set(undefined);
			createBook.fields.originalPrice.set(undefined);
			createBook.fields.currencyCode.set(undefined);
		}
	});
</script>

<main class="container flex flex-col gap-2 p-2">
	<div class="space-y-1">
		<div class="flex items-center gap-2">
			<a
				href={resolve(`series/${data.seriesInfo.id}`)}
				class="btn preset-tonal btn-sm"
				aria-label={m.common_cancel()}
				title={m.common_cancel()}
			>
				<ChevronLeft class="size-4" />
			</a>
			<h1 class="text-2xl font-bold">{m.dialog_book_add_title()}</h1>
		</div>
		<p class="truncate text-sm text-surface-500">{data.seriesInfo.title}</p>
	</div>

	<form
		{...createBook.enhance(handleEnhance)}
		class="grid grid-cols-1 items-start gap-2 lg:grid-cols-[19rem_1fr]"
	>
		<input {...createBook.fields.seriesId.as('hidden', data.seriesInfo.id)} />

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
				<input {...createBook.fields.coverFileId.as('hidden', coverFileId)} />
				{#each createBook.fields.coverFileId.issues() as issue (issue.message)}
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
							{...createBook.fields.volumeNumber.as('number')}
							placeholder={m.form_book_cu_volume_placeholder()}
						/>
						{#each createBook.fields.volumeNumber.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_isbn_label()}</span>
						<input
							class="input"
							{...createBook.fields.isbn.as('text')}
							placeholder={m.form_book_cu_isbn_placeholder()}
						/>
						{#each createBook.fields.isbn.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_status_label()}</span>
						<select class="select" {...createBook.fields.status.as('select')}>
							{#each book.bookStatusEnum.options as opt (opt)}
								<option value={opt}>{getBookStatusText(opt)}</option>
							{/each}
						</select>
						{#each createBook.fields.status.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_readstatus_label()}</span>
						<select class="select" {...createBook.fields.readStatus.as('select')}>
							{#each book.readStatusEnum.options as opt (opt)}
								<option value={opt} disabled={statusValue !== 'Owned' && opt !== 'Not Read'}>
									{getReadStatusText(opt)}
								</option>
							{/each}
						</select>
						{#each createBook.fields.readStatus.issues() as issue (issue.message)}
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
							{...createBook.fields.paidPrice.as('text')}
							placeholder={m.form_book_cu_paid_placeholder()}
						/>
						{#each createBook.fields.paidPrice.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<label class="label">
						<span class="label-text">{m.form_book_cu_original_label()}</span>
						<input
							class="input"
							inputmode="decimal"
							step="0.01"
							{...createBook.fields.originalPrice.as('text')}
							placeholder={m.form_book_cu_original_placeholder()}
						/>
						{#each createBook.fields.originalPrice.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</label>

					<div>
						<CurrencyCodeInput
							bind:selected={
								() => createBook.fields.currencyCode.value() || null,
								(v) => createBook.fields.currencyCode.set(v ?? undefined)
							}
						/>
						<input
							{...createBook.fields.currencyCode.as(
								'hidden',
								createBook.fields.currencyCode.value() ?? ''
							)}
						/>
						{#each createBook.fields.currencyCode.issues() as issue (issue.message)}
							<p class="text-sm text-error-500">{issue.message}</p>
						{/each}
					</div>

					<label class="label">
						<span class="label-text">{m.form_book_cu_boughtat_label()}</span>
						<MonthInput bind:value={boughtAtValue} id="create-book-boughtAt" />
						<input {...createBook.fields.boughtAt.as('hidden', boughtAtValue)} />
						{#each createBook.fields.boughtAt.issues() as issue (issue.message)}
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
							<input class="input" {...createBook.fields.startedAt.as('date')} />
							{#each createBook.fields.startedAt.issues() as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>

						<label class="label">
							<span class="label-text">{m.form_book_cu_completedat_label()}</span>
							<input class="input" {...createBook.fields.completedAt.as('date')} />
							{#each createBook.fields.completedAt.issues() as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>

						<label class="label">
							<span class="label-text">{m.form_book_cu_readcount_label()}</span>
							<input
								class="input"
								{...createBook.fields.readCount.as('number')}
								placeholder={m.form_book_cu_readcount_placeholder()}
							/>
							{#each createBook.fields.readCount.issues() as issue (issue.message)}
								<p class="text-sm text-error-500">{issue.message}</p>
							{/each}
						</label>
					</div>
				</section>
			{/if}

			<div class="flex items-center justify-end gap-2">
				<a href={resolve(`series/${data.seriesInfo.id}`)} class="btn preset-tonal">
					{m.common_cancel()}
				</a>
				<button type="submit" class="btn preset-filled">
					{m.dialog_book_add_submit()}
				</button>
			</div>
		</div>
	</form>
</main>
