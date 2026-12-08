module.exports = function utilsIsValidUrl(value) {
	if (typeof value !== "string") return false;

	try {
		const url = new URL(value);
		return ["http:", "https:"].includes(url.protocol);
	} catch (err) {
		return false;
	}
}