const path = require('path');
const fp = require('fastify-plugin');
/**
 * Registra o sistema de Ui do fastify
 */
async function fastifyRegisterUi(fastify) {
	// Swagger: Configuração base
	fastify.register(require('@fastify/swagger'), {
		swagger: {
			info: {
				title: 'API NFC-e',
				version: '1.0.0'
			}
		}
	});

	// UI: Interface
	fastify.register(require('@fastify/swagger-ui'), {
		routePrefix: '/docs',
		openapiOverload: false,

		// FIX PARA BUILD
		baseDir: process.env.NODE_ENV === 'dev' ? undefined : path.join(__dirname, 'static'),

		uiConfig: {
			layout: 'BaseLayout',
			deepLinking: false
		},
	});
}

module.exports = fp(fastifyRegisterUi);