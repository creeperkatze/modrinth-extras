<script setup lang="ts">
const props = defineProps<{
	id: string
	title: string
}>()

const embed = `https://www.youtube-nocookie.com/embed/${props.id}?rel=0`
</script>

<template>
	<section class="featured-video">
		<div class="container">
			<div class="card">
				<h3 class="heading">As seen on KasaiSora</h3>
				<iframe
					class="player"
					:src="embed"
					:title="title"
					allow="
						accelerometer;
						clipboard-write;
						encrypted-media;
						gyroscope;
						picture-in-picture;
						web-share;
					"
					referrerpolicy="strict-origin-when-cross-origin"
					loading="lazy"
					allowfullscreen
				/>
			</div>
		</div>
	</section>
</template>

<style scoped>
.featured-video {
	padding: 16px 24px 32px;
}

.container {
	max-width: 1152px;
	margin: 0 auto;
}

.card {
	padding: 16px;
	border-radius: 12px;
	border: 1px solid var(--vp-c-bg-soft);
	background-color: var(--vp-c-bg-soft);
}

.heading {
	margin: 0 auto 16px;
	font-size: 1.5rem;
	font-weight: 600;
	text-align: center;
}

.card > * {
	max-width: 840px;
	margin-inline: auto;
}

.player {
	display: block;
	width: 100%;
	aspect-ratio: 16 / 9;
	border: 0;
	border-radius: 8px;
	background: #000;
}

@media (min-width: 640px) {
	.featured-video {
		padding-left: 48px;
		padding-right: 48px;
	}
}

@media (min-width: 960px) {
	.featured-video {
		padding-left: 64px;
		padding-right: 64px;
	}
}
</style>
