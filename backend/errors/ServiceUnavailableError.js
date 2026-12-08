module.exports = class ServiceUnavailableError extends Error {
	constructor(message = "Serviço temporariamente indisponível. Tente novamente mais tarde.") {
		super(message);
		this.name = "ServiceUnavailableError";
		this.statusCode = 503;
	}
}