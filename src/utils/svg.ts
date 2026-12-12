// Inline SVG as an image URL, which keeps a canvas exportable
export function svgDataUrl(svg: string): string {
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// Sets the root attributes, replacing any that are already there
export function withSvgAttributes(svg: string, attributes: Record<string, string>): string {
	return svg.replace(/<svg\b[^>]*>/, (tag) => {
		let result = tag
		for (const [name, value] of Object.entries(attributes)) {
			const pattern = new RegExp(`\\s${name}="[^"]*"`)
			const attribute = ` ${name}="${value}"`
			result = pattern.test(result)
				? result.replace(pattern, attribute)
				: result.replace(/^<svg\b/, `<svg${attribute}`)
		}
		return result
	})
}
