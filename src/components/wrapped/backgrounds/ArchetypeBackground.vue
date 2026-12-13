<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-rays absolute" />
	</div>
</template>

<style>
/* Centred behind the illustration */
.wrapped-rays {
	left: 72%;
	top: 50%;
	width: 1800px;
	height: 1800px;
	translate: -50% -50%;
	background: repeating-conic-gradient(
		color-mix(in srgb, var(--color-brand) 14%, transparent) 0deg 7deg,
		transparent 7deg 20deg
	);
	-webkit-mask-image: radial-gradient(circle, black, transparent 45%);
	mask-image: radial-gradient(circle, black, transparent 45%);
	animation: wrapped-rays-spin 90s linear infinite;
}

@keyframes wrapped-rays-spin {
	to {
		rotate: 360deg;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-rays {
		animation: none;
	}
}
</style>
