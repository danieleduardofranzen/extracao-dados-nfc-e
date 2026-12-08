const utilsWithRetry = require("../../utils/utilsWithRetry");
const NfceService = require("./services/NfceService");

class NfceController {

	//
	//
	//
	async create(request, reply) {

		const response = await utilsWithRetry(() => NfceService.create(request.body));
		return reply.code(200).send(response);
	}

	//
	//
	//
	async enrichment(request, reply) {
		const response = await utilsWithRetry(() => NfceService.enrichment(request.body));
		return reply.code(200).send(response);
	}

	//
	//
	//
	async giftRedeem(request, reply) {
		const response = await utilsWithRetry(() => NfceService.giftRedeem(request.body));
		return reply.code(200).send(response);
	}

	//
	//
	//
	async getProducts(request, reply) {
		const response = await utilsWithRetry(() => NfceService.getProducts(request.query));
		return reply.code(200).send(response);
	}
}

module.exports = new NfceController();