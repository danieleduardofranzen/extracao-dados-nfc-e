
const readline = require('node:readline/promises');

const CONFIG = {
	start: 50,
	step: 50,
	max: 50000,
	requestsPerWorker: 3,
	timeout: 5000,
};

async function test(url, concurrency) {
	let total = 0;
	let errors = 0;
	let totalLatency = 0;
	let failed = false;

	async function worker() {
		for (let i = 0; i < CONFIG.requestsPerWorker; i++) {
			if (failed) return;

			const start = performance.now();

			try {
				const response = await fetch(url, {
					signal: AbortSignal.timeout(CONFIG.timeout),
				});

				const latency = performance.now() - start;

				total++;
				totalLatency += latency;

				if (!response.ok || latency >= CONFIG.timeout) {
					errors++;
					failed = true;
				}

				await response.body?.cancel();

			} catch {
				const latency = performance.now() - start;

				total++;
				errors++;
				totalLatency += latency;
				failed = true;
			}
		}
	}

	await Promise.all(
		Array.from(
			{ length: concurrency },
			() => worker()
		)
	);

	return {
		concurrency,
		total,
		errors,
		errorRate: total > 0 ? (errors / total) * 100 : 0,
		avgLatency: total > 0 ? totalLatency / total : 0,
		failed,
	};
}

function printResult(result) {
	console.log(`Concurrency: ${result.concurrency}`);
	console.log(`Total: ${result.total}`);
	console.log(`Errors: ${result.errors}`);
	console.log(`Error Rate: ${result.errorRate.toFixed(2)}%`);
	console.log(`Avg Latency: ${result.avgLatency.toFixed(2)} ms`);
	console.log('-----');
}

async function main() {
	const rl = readline.createInterface({
		input: process.stdin,
		output: process.stdout,
	});

	const url = (await rl.question('API Address: ')).trim();
	rl.close();

	try {
		new URL(url);
	} catch {
		console.log('Invalid URL.');
		return;
	}

	console.log('\nStarting load test...\n');

	let maxStableConcurrency = 0;

	for (
		let concurrency = CONFIG.start;
		concurrency <= CONFIG.max;
		concurrency += CONFIG.step
	) {
		const result = await test(url, concurrency);

		printResult(result);

		if (result.failed) {
			console.log('\nFAILURE DETECTED');
			console.log(`Max stable concurrency: ${maxStableConcurrency}`);
			console.log(`Break point: ${concurrency}`);
			return;
		}

		maxStableConcurrency = concurrency;
	}

	console.log('\nMAXIMUM CONCURRENCY REACHED');
	console.log(`Max stable concurrency: ${maxStableConcurrency}`);
	console.log('Break point: Not detected');
}

main().catch(console.error);
