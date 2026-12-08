const axios = require("axios");
const ServiceUnavailableError = require("../errors/ServiceUnavailableError");

module.exports = async function utilsFetchUrl(url) {
	try {
		const response = await axios.get(url, {
			timeout: 10000,
			validateStatus: () => true, // evita throw automático
			headers: {
				"User-Agent": "Mozilla/5.0"
			}
		});

		const contentType = response.headers["content-type"] || "";

		return {
			status: response.status,
			headers: response.headers,
			data: contentType.includes("application/json")
				? response.data
				: response.data // HTML ou texto
		};

	} catch (err) {
		throw new ServiceUnavailableError();
	}
}