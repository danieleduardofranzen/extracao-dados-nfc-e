/**
 * Registra hooks no fastify
 */
function fastifyRegisterHooks(fastify) {
	// Hook: Automatiza Tags e garante que o schema exista
	fastify.addHook('onRoute', (routeOptions) => {
		const prefix = routeOptions.prefix;

		if (prefix) {
			// Inicializa o schema caso a rota não tenha um definido
			routeOptions.schema = routeOptions.schema || {};

			// Se não houver tags, extrai do prefixo (ex: /v1/nfce -> nfce)
			if (!routeOptions.schema.tags) {
				const tagName = prefix
					.replace(/\/v\d+/, '') // Remove /v1, /v2, etc.
					.replace(/\//g, '')    // Remove barras restantes
					.toUpperCase();        // Deixa em destaque

				routeOptions.schema.tags = [tagName];
			}
		}
	});
	//
}

module.exports = fastifyRegisterHooks;