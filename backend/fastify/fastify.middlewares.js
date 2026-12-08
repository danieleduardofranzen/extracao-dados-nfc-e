const errorHandler = require("../middlewares/errorHandler");
const fp = require('fastify-plugin');
/**
 * Registra os middlewares
 */
async function fastifyRegisterMiddlewares(fastify) {
	// (fastify) para pegar o ip real do cliente que vem no proxy

	// handler de erros
	fastify.register(() => errorHandler(fastify));
	//

	//cors
	fastify.register(require('@fastify/cors'), {
		origin: "*", // libera tudo
		methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
		allowedHeaders: ["Content-Type", "Authorization"],
		maxAge: 86400 // Cache de 24 horas para o preflight (OPTIONS)
	});
}
module.exports = fp(fastifyRegisterMiddlewares);