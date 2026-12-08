
/**
 * Registrando as rotas da api V1
 */
function fastifyRegisterV1Routes(fastify) {
	// nfce
	fastify.register(require('./nfce/NfceRoute'), { prefix: '/v1/nfce' });
}


module.exports = fastifyRegisterV1Routes;