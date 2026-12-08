const ServiceUnavailableError = require("../errors/ServiceUnavailableError");
const utilsIsServiceUnavailableError = require("../utils/utilsIsServiceUnavailableError");

/**
 * Middlewares para mensagem de erro para o cliente
 */
module.exports = async function errorHandler(fastify) {
	console.log('middleware -> errorHandler registrado');
	fastify.setErrorHandler((error, request, reply) => {
		const statusCode = error.statusCode || 500;
		if (statusCode === 500) {
			error.code = statusCode;
			if (utilsIsServiceUnavailableError(error))
				throw new ServiceUnavailableError();
			console.error(error.stack? error.stack : error.message);
			reply.code(statusCode).send({
				error: "Erro interno do servidor"
			});
		} else {
			reply.code(statusCode).send({
				error: error.message || "Erro interno do servidor"
			});
		}
	});
}
