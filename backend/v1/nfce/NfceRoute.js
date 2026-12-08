const BrazilianStatesEnum = require("../enums/BrazilianStatesEnum");
const NfceController = require("./NfceController");

async function routes(fastify, options) {

	//
	//
	//
	fastify.post(
		"/",
		{
			schema: {
				summary: "Extrai as informações da nota fiscal por meio de uma URL.",
				body: {
					type: "object",
					required: ["url"],
					properties: {
						url: { type: "string" },
					},
				},
				response: {
					200: {
						type: "object",
						properties: {
							message: { type: "string" },
							uuid: { type: "string" },
						},
					},
				},
			},
		},
		NfceController.create,
	);

	//
	//
	//
	fastify.patch(
		"/",
		{
			schema: {
				summary: "A foto do cliente é usada para complementar o GTIN dos produtos da nota fiscal informada.",
				body: {
					type: "object",
					required: ["uuid"],
					properties: {
						uuid: { type: "string" },
						base64Picture: { type: "string" },
					},
				},
				response: {
					200: {
						type: "object",
						properties: {
							message: { type: "string" },
							uuid: { type: "string" },
							updatedCount: { type: "integer" },
						},
					},
				},
			},
		},
		NfceController.enrichment,
	);

	//
	//
	//
	fastify.patch(
		"/giftRedeem/",
		{
			schema: {
				summary: "A plataforma digital valida as ações do cliente e, com isso, consegue oferecer mimos aos seus clientes.",
				body: {
					type: "object",
					required: ["uuid"],
					properties: {
						uuid: { type: "string" },
					},
				},
				response: {
					200: {
						type: "object",
						properties: {
							receive_gift_1: { type: "integer" },
							receive_gift_2: { type: "integer" },
						},
					},
				},
			},
		},
		NfceController.giftRedeem,
	);

	//
	//
	//
	fastify.get(
		"/products/",
		{
			schema: {
				summary: "Pesquise os produtos das notas enviadas anteriormente.",
				querystring: {
					type: "object",
					required: ["uf", "city", "filter", "page"],
					properties: {
						uf: {
							type: "string",
							description: "Sigla da Unidade Federativa (ex: PR, SP)",
							default: BrazilianStatesEnum.PR
						},
						city: {
							type: "string",
							description: "Nome completo do município",
							default: "Toledo"
						},
						filter: { type: "string" },
						page: {
							type: "integer",
							description: "Índice da página de resultados (inicia em 1)",
							default: 1,
							minimum: 1
						}
					},
				},
				response: {
					200: {
						description: "Lista de produtos encontrados",
						type: "array",
						items: {
							type: "object",
							properties: {
								product_name: { type: "string" },
								gtin: { type: "string" },
								unit_price: { type: "string" },
								unit: { type: "string" },
								issued_at: {
									type: "string",
									format: "date-time"
								},
								company_name: { type: "string" },
								address: { type: "string" }
							}
						}
					}
				}
			},
		},
		NfceController.getProducts,
	);
}

module.exports = routes;
