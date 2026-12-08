/**
 * Start do servidor fastify
 */
async function fastifyStartServer({ fastify, port, host }) {
	try {
		await fastify.ready();

		const address = await fastify.listen({
			port, host,
			reusePort: true, // Cada worker escuta a mesma porta direto no kernel:
			backlog: 511 // Valor comum em servidores de alta performance como Nginx
		});
		console.log(`Server: ${address}`);
		console.log(`Docs: ${address}/docs`);
	} catch (err) {
		fastify.log.error(err);
		process.exit(1);
	}
}

module.exports = {
	fastifyStartServer
};
