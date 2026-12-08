require('dotenv').config();
const cluster = require('cluster');
const os = require('os');


const Fastify = require('fastify');
const fastifyRegisterHooks = require('./fastify/fastify.hook');
const fastifyRegisterUi = require('./fastify/fastify.ui');
const { fastifyStartServer } = require('./fastify/fastify.server');
const fastifyRegisterMiddlewares = require('./fastify/fastify.middlewares');
const fastifyRegisterV1Routes = require('./v1/fastifyRegisterV1Routes');

const port = parseInt(process.env.FASTIFY_PORT);
const host = process.env.FASTIFY_HOST;

const fastify = Fastify({
	logger: { level: 'error' },
	bodyLimit: parseInt(process.env.FASTIFY_BODY_LIMIT) || 1048576,
	disableRequestLogging: true,
	keepAliveTimeout: 5000,
	trustProxy: true,
});

// Encapsule os registros em um contexto assíncrono para não bloquear o event loop no boot
const start = async () => {
	try {
		// Registrando Ui do fastify
		fastifyRegisterUi(fastify);

		// Registrando Ui do fastify
		fastifyRegisterMiddlewares(fastify);

		// Registrando hooks do fastify
		fastifyRegisterHooks(fastify);

		// Registrar Rotas V1
		fastifyRegisterV1Routes(fastify);

		//Inicia o servidor fastify
		fastifyStartServer({ fastify, port, host });
	} catch (err) {
		fastify.log.error(err);
		process.exit(1);
	}
};


if (parseInt(process.env.FASTIFY_CLUSTERS) === -1) {
	start();
	return;
}
if (cluster.isPrimary) {
	const numCPUs = Math.min(parseInt(process.env.FASTIFY_CLUSTERS) || os.cpus().length, os.cpus().length);

	console.log(`Master ${process.pid} gerenciando ${numCPUs} workers`);

	for (let i = 0; i < numCPUs; i++) {
		cluster.fork();
	}

	cluster.on('exit', (worker, code, signal) => {
		// Evita restart imediato em caso de erro crítico repetitivo
		console.error(`Worker ${worker.process.pid} morreu (code: ${code}). Reiniciando em 1s...`);
		setTimeout(() => cluster.fork(), 1000);
	});

} else {
	start();
}