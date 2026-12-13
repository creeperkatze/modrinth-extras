const IMAGE_TIMEOUT_MS = 5000

// Resolves to null when the image fails or takes too long
export function loadImage(url: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const image = new Image()
		// Without CORS a canvas drawing it couldn't be exported anymore
		image.crossOrigin = 'anonymous'
		const timer = setTimeout(() => resolve(null), IMAGE_TIMEOUT_MS)
		image.onload = () => {
			clearTimeout(timer)
			resolve(image)
		}
		image.onerror = () => {
			clearTimeout(timer)
			resolve(null)
		}
		image.src = url
	})
}
