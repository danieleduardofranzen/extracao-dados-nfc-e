const BadRequestError = require("../../../errors/BadRequestError");
const InternalServerError = require("../../../errors/InternalServerError");
const ServiceUnavailableError = require("../../../errors/ServiceUnavailableError");
const utilsFetchUrl = require("../../../utils/utilsFetchUrl");
const utilsIsValidUrl = require("../../../utils/utilsIsValidUrl");
const utilsNormalizeText = require("../../../utils/utilsNormalizeText");
const UtilsUuid = require("../../../utils/UtilsUuid");
const cache = require("../../config/cache");
const { db } = require("../../config/database");
const NfceRepository = require("../NfceRepository");
const NfcePRStrategy = require("./createStrategies/NfcePRStrategy");
const processOCREnrichmentNormalization = require("./processOCREnrichmentNormalization");

class NfceService {


	#STRATEGIES = {
		"www.fazenda.pr.gov.br": NfcePRStrategy,
		// Adicione novos estados aqui
	};

	//
	//
	//
	async create(data) {

		const url = data.url;
		if (!utilsIsValidUrl(url)) {
			throw new BadRequestError('Url inválida.');
		}

		const parsed = new URL(url);

		const strategyClass = this.#STRATEGIES[parsed.hostname];
		// 1. Verifica se o hostname existe e se a URL é válida para aquela estratégia
		if (!strategyClass?.supportedState(url)) {
			const supportedStates = Object
				.values(this.#STRATEGIES)
				.map(strategy => strategy.brazilianState())
				.join(", ");

			throw new BadRequestError(
				`Não oferecemos suporte para notas fiscais deste estado. Estados suportados: ${supportedStates}`
			);
		}

		const fetchNfceResponse = await utilsFetchUrl(url);
		if (!fetchNfceResponse || fetchNfceResponse.status !== 200) { // Servidor externo não está respondendo.
			throw new ServiceUnavailableError();
		}

		const strategyResponse = await strategyClass.process(fetchNfceResponse.data);
		if (!strategyResponse) {
			throw new InternalServerError('Não foi possível processar sua nota, tente novamente mais tarde.');
		}

		return {
			uuid: strategyResponse.uuid,
			message: 'Ação realizada com sucesso.'
		};
	}

	// - Regra_1: Nota deve existir
	// - Regra_2: Nota só pode ser enriquecida 1 vez
	// - Rugra_3: O Ocr deve encontra ao menos 1 GTIN válido
	// - Rugra_4: Detectar concorrencia devido ao gap da Etapa 1(connection_1) e Etapa 3(connection_2)
	async enrichment(data) {

		let nfceItems;
		const bufferId = UtilsUuid.toBinary(data.uuid);

		// Etapa 1 -> 
		// - Capta a lista de itens da nota fiscal informada

		const connection_1 = await db.getConnection();
		try {
			nfceItems = await NfceRepository.findItemsForEnrichment(connection_1, bufferId);
			if (nfceItems.length === 0) {
				throw new BadRequestError('Nota não encontrada') // Regra_1
			}
			if (nfceItems.some(item => item.gtin != null && item.gtin !== '')) {
				throw new BadRequestError('Nota já foi usada anteriormente.') // Regra_2
			}
		} finally {
			connection_1.release();
			/** Libera a conexão, pois a próxima etapa do OCR ela é bem lenta, ou seja,
			 * é mais viável abrir outra conexão após esse período do que deixar a primeira
			 * conexão pendurada até processar o OCR para dai começar a segunda transação.
			 */
		}

		// Etapa 2 
		// - Capta os resultados do OCR

		const results = await processOCREnrichmentNormalization(data.base64Picture, nfceItems);
		if (results.length === 0) {
			throw new BadRequestError('Nenhum GTIN foi encontrado.') // Regra_3
		}

		// Etapa 3
		// - Atualiza os GTINs encontrado e atualiza o status dos mimos especificamento o mimo 2

		const connection_2 = await db.getConnection();
		try {
			await connection_2.beginTransaction();

			const nfceWasEnriched = await NfceRepository.nfceWasEnriched(connection_2, bufferId)
			if (nfceWasEnriched) {
				throw new BadRequestError('Nota já foi usada anteriormente.') // Regra_4
			}

			await NfceRepository.updateGtinsAndGift(connection_2, bufferId, results);
			await connection_2.commit();

		} catch (error) {
			await connection_2.rollback();
			throw error;
		} finally {
			connection_2.release();
		}

		return {
			uuid: data.uuid,
			updatedCount: results.length,
			message: 'Ação concluida com sucesso. Foram detectados ' + results.length + ' itens.'
		};
	}

	//
	//
	//
	async giftRedeem(data) {
		const hexUuid = data.uuid;
		const bufferId = UtilsUuid.toBinary(hexUuid);
		return await NfceRepository.giftRedeem(bufferId);
	}

	//
	//
	//
	async getProducts(query) {

		const minQuertyLen = 3;
		if (query.filter.length < minQuertyLen)
			throw new BadRequestError('O filtro deve ter no mínimo ' + minQuertyLen + ' caracteres.');

		const cacheKey = `products:${query.uf}:${query.city}:${query.filter}:${query.page}`;

		// Tenta pegar do cache
		/**
		 * Esse mecanismo de cache não necessariamente tem o objetivo tando de cache, mas sim
		 * algo no sentido ou muito similar a de um Leaky Bucket, que é tentar controlar um pouco a vazão das consultas no banco.
		 * Com isto em um curto período de tempo se vir uma rajada, ela será controlada e não passará toda ela
		 * para o banco de dados, diminuindo o gargalo do sistema.
		 */
		const cacheLeackInSeconds = 0.5;
		const cached = cache.get(cacheKey);
		if (cached) return cached;

		// Busca no banco
		const result = await NfceRepository.findProducts({
			uf: utilsNormalizeText(query.uf),
			city: utilsNormalizeText(query.city),
			filter: utilsNormalizeText(query.filter),
			page: query.page
		});

		// cache de suspiro para o banco
		cache.set(cacheKey, result, cacheLeackInSeconds);

		return result;
	}


}

module.exports = new NfceService();