const mysql = require('mysql2/promise');
const os = require('os');

const cpuCount = os.cpus().length;

// regra prática:
const CONNECTIONS_PER_CPU = cpuCount * 0.7; // cada CPU tem 70% do poder de uso

const connectionLimit = parseInt(Math.min(
	50, // HARD LIMIT (proteção)
	Math.max(10, cpuCount * CONNECTIONS_PER_CPU)
));

const pool = mysql.createPool({
	host: process.env.DB_HOST,
	port: process.env.DB_PORT,
	user: process.env.DB_USER,
	password: process.env.DB_PASSWORD,
	database: process.env.DB_DATABASE,

	waitForConnections: true,

	connectionLimit, // auto ajustável
	maxIdle: connectionLimit,
	idleTimeout: 60000, // 60 segundos antes de fechar conexão inativa

	queueLimit: connectionLimit * 100, // Limitado para evitar avalanche


	enableKeepAlive: true,
	keepAliveInitialDelay: 10000,

	// timezone consistente
	timezone: 'Z',
});

async function testDBConnection() {
	let connection;

	console.log(`DB Pool iniciado com ${connectionLimit} conexões em ${process.env.DB_HOST}:${process.env.DB_PORT}`);
	try {
		connection = await pool.getConnection();
		console.log('Conexão com o banco estabelecida com sucesso.');
	} catch (error) {
		console.error('Falha ao conectar ao banco');
		console.error('Erro:', error.code);
		await pool.end();
		process.exit(1);
	} finally {
		connection?.release();
	}
}

testDBConnection();

module.exports = { db: pool };