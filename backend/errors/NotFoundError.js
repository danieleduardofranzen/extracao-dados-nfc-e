module.exports = class NotFoundError extends Error {
	constructor(message = "Recurso não encontrado") {
		super(message);
		this.name = "NotFoundError";
		this.statusCode = 404;
	}
}