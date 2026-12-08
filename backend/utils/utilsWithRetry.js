const utilsIsServiceUnavailableError = require("./utilsIsServiceUnavailableError");
const utilsSleep = require("./utilsSleep");

module.exports = async function utilsWithRetry(fn, options = {}) {
	const {
		retries = 2,
		delay = 100,        // delay inicial
		maxDelay = 1000,    // limite
		factor = 2          // exponencial
	} = options;

	let attempt = 0;

	while (true) {
		try {
			return await fn();
		} catch (err) {

			// só retry se for erro de fila/conexão
			const isRetryable = utilsIsServiceUnavailableError(err);

			if (!isRetryable || attempt >= retries) {
				throw err;
			}
			const wait = Math.min(delay * (factor ** attempt), maxDelay);
			await utilsSleep(wait);
			attempt++;
		}
	}
}