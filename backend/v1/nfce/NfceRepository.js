const BadRequestError = require("../../errors/BadRequestError");
const utilsIsValidGTIN = require("../../utils/utilsIsValidGTIN");
const utilsParseDateBR = require("../../utils/utilsParseDateBR");
const UtilsUuid = require("../../utils/UtilsUuid");
const { db } = require("../config/database");
const NfceModel = require("./models/NfceModel");

class NfceRepository {

	//
	//
	//
	async insert(nfce) {

		// Validação do tipo de dado
		if (!(nfce instanceof NfceModel)) throw new TypeError('nfce not is NfceModel');

		const uuidBin = UtilsUuid.generateBinary();
		const uuidString = UtilsUuid.toString(uuidBin);

		const connection = await db.getConnection();
		await connection.beginTransaction();

		try {
			// já converte data (evita STR_TO_DATE no banco)
			const issuedAt = utilsParseDateBR(nfce.issuedAt);

			// INSERT NFC-e
			await connection.execute(`
				INSERT INTO nfce 
				(id, access_key, company_name, cnpj, address, city, uf, issued_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			`, [
				uuidBin,
				nfce.accessKey,
				nfce.company,
				nfce.cnpj,
				nfce.address,
				nfce.city,
				nfce.uf,
				issuedAt,
			]);

			// INSERT dos produtos
			const groupedItems = new Map();

			for (const item of nfce.items) {
				const key = item.name.trim().toUpperCase();

				if (groupedItems.has(key)) {
					groupedItems.get(key).quantity += 1;
				} else {
					groupedItems.set(key, {
						...item,
						quantity: Number(item.quantity)
					});
				}
			}

			const values = [];
			const params = [];

			for (const item of groupedItems.values()) {
				values.push("(?, ?, ?, ?, ?, ?, ?)");
				params.push(
					UtilsUuid.generateBinary(),
					uuidBin,
					item.ncm,
					item.name,
					item.quantity,
					item.unit,
					item.unitPrice,
				);
			}

			await connection.execute(`
				INSERT INTO nfce_items (id, nf_id, product_ncm, product_name, quantity, unit, unit_price)
				VALUES ${values.join(',')}
			`, params);

			await connection.commit();
		} catch (error) {
			await connection.rollback();

			if (error?.code === 'ER_DUP_ENTRY') {
				throw new BadRequestError('Esta nota já foi escaneada anteriormente.');
			}

			// Outro erros...
			throw error;
		} finally {
			connection.release();
			return uuidString;
		}
	}

	//
	//
	//
	async findItemsForEnrichment(connection, bufferId) {
		// parte crítica: usando lock pessimista -> FOR UPDATE
		const [rows] = await connection.execute(
			"SELECT id, gtin, product_name FROM nfce_items WHERE nf_id = ? ORDER BY id ASC FOR UPDATE",
			[bufferId]
		);
		return rows;
	}

	//
	//
	//
	async nfceWasEnriched(connection, bufferId) {
		// parte crítica: usando lock pessimista -> FOR UPDATE
		const [rows] = await connection.execute(
			`SELECT 1 FROM nfce_items WHERE nf_id = ? AND gtin IS NOT NULL AND gtin != '' LIMIT 1 FOR UPDATE`,
			[bufferId]
		);
		return rows.length > 0;
	}


	//
	//
	//
	async updateGtinsAndGift(connection, bufferId, results) {
		if (!results.length) return;

		const cases = [];
		const ids = [];
		const values = [];

		for (const r of results) {
			cases.push("WHEN ? THEN ?");
			values.push(r.id, r.gtin.padStart(14, '0'));
			ids.push(r.id);
		}

		const sql = `
			UPDATE nfce n JOIN nfce_items it ON it.nf_id = n.id
			SET 
				it.gtin = CASE it.id
					${cases.join("\n")}
				END,
				n.receive_gift_2 = ?
			WHERE 
				it.id IN (${ids.map(() => "?").join(",")})
				AND n.id = ?
		`;

		await connection.execute(sql, [
			...values,
			results.length,   // receive_gift_2
			...ids,
			bufferId
		]);
	}

	//
	//
	//
	async giftRedeem(bufferId) {
		// parte crítica: usando lock pessimista -> FOR UPDATE

		const connection = await db.getConnection();
		await connection.beginTransaction();

		try {
			// O 'FOR UPDATE' impede que outra requisição leia esses dados até o commit
			const [rows] = await connection.execute(
				"SELECT receive_gift_1, receive_gift_2 FROM nfce WHERE id = ? FOR UPDATE",
				[bufferId]
			);
			const gifts = {
				receive_gift_1: 0,
				receive_gift_2: 0,
			};
			if (!rows || rows.length === 0) {
				await connection.rollback();
				return gifts;
			}

			gifts.receive_gift_1 = rows[0].receive_gift_1;
			gifts.receive_gift_2 = rows[0].receive_gift_2;


			// Só faz o update se houver algo para zerar
			if (gifts.receive_gift_1 || gifts.receive_gift_2) {
				await connection.execute(
					"UPDATE nfce SET receive_gift_1 = 0, receive_gift_2 = 0 WHERE id = ?",
					[bufferId]
				);
			}

			await connection.commit();
			return gifts;

		} catch (error) {
			await connection.rollback();
			throw error;
		} finally {
			connection.release();
		}
	}


	//
	//
	//
	async #findProductsByGtin({ uf, city, filter, page = 1, limit = 10 }) {

		const safeLimit = Math.min(parseInt(limit, 10) || 10, 100);
		const safePage = Math.max(parseInt(page, 10) || 1, 1);
		const safeOffset = (safePage - 1) * safeLimit;
		const maxExecutionTime = parseInt(process.env.DB_CONNECT_TIMEOUT, 10) * 1000;

		const params = [uf, city, filter.padStart(14, '0')];

		const sql = `
			SELECT
				/*+ HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime})*/
				it.product_name,
				it.gtin,
				SUBSTRING_INDEX(GROUP_CONCAT(it.unit_price ORDER BY n.issued_at DESC), ',', 1) AS unit_price,
				MAX(it.unit) AS unit,
				DATE(n.issued_at) AS issued_at,
				MAX(n.company_name) AS company_name,
				MAX(n.address) AS address
			FROM nfce_items it
			INNER JOIN nfce n ON it.nf_id = n.id
			WHERE n.uf = ? AND n.city = ? AND it.gtin = ?
			GROUP BY
				DATE(n.issued_at),
				it.product_name,
				n.cnpj
			ORDER BY 
				DATE(n.issued_at) DESC,
				it.product_name ASC,
				n.cnpj ASC
			LIMIT ${safeLimit} OFFSET ${safeOffset};
		`;

		/**
		 * - + HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime})
		 * Define a estratégia de junção entre as tabelas, prioriza nfce_items na execução 
		 * e estabelece um tempo máximo para a consulta.
		 * 
		 * - SUBSTRING_INDEX(GROUP_CONCAT(unit_price ORDER BY issued_at DESC), ',', 1) AS unit_price:
		 *   caso o preço mudar no dia pega o mais recente.
		 * 
		 * - DATE(issued_at) AS issued_at: evitar vazar a hora da compra para o frontend
		 * 
		 * - MAX Estão sendo usados no lugar do group by pois se torna mais eficiente
		 * 
		 * - GROUP BY do DATE(issued_at): Ignorar horas, minutos, segundos... Para o agrupamento
		 */

		const [rows] = await db.execute(sql, params);

		//// DEBUG de SQL
		//this.#showSQLDebug(sql, params);

		return rows;
	}

	//
	//
	//
	async #findProductsByName({ uf, city, filter, page = 1, limit = 10 }) {
		const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
		const safePage = Math.max(parseInt(page, 10) || 1, 1);
		const safeOffset = (safePage - 1) * safeLimit;
		const maxExecutionTime = parseInt(process.env.DB_CONNECT_TIMEOUT, 10) * 1000;

		const textFilter = `%${filter}%`;

		const params = [
			uf,
			city,
			textFilter,
			uf,
			city,
			uf,
			city,
			textFilter
		];

		const sql = `
			WITH matched_gtins AS (
				SELECT /*+ HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime}) */
					DISTINCT it.gtin
				FROM nfce_items it
				INNER JOIN nfce n ON n.id = it.nf_id
				WHERE n.uf = ? AND n.city = ?
					AND it.gtin IS NOT NULL
					AND it.product_name LIKE ?
			),
			candidates AS (
			
				-- Produtos identificados pelo GTIN
				SELECT /*+ HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime}) */
					it.product_name,
					it.gtin,
					it.unit_price,
					it.unit,
					n.issued_at,
					n.company_name,
					n.cnpj,
					n.address
				FROM matched_gtins mg
				INNER JOIN nfce_items it ON it.gtin = mg.gtin
				INNER JOIN nfce n ON n.id = it.nf_id
				WHERE n.uf = ? AND n.city = ?

				UNION ALL

				-- Produtos sem GTIN identificados pelo nome
				SELECT /*+ HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime}) */
					it.product_name,
					it.gtin,
					it.unit_price,
					it.unit,
					n.issued_at,
					n.company_name,
					n.cnpj,
					n.address
				FROM nfce_items it
				INNER JOIN nfce n ON n.id = it.nf_id
				WHERE n.uf = ? AND n.city = ?
					AND it.gtin IS NULL
					AND it.product_name LIKE ?
			)
					
			SELECT
				product_name,
				gtin,
				SUBSTRING_INDEX(GROUP_CONCAT(unit_price ORDER BY issued_at DESC), ',', 1) AS unit_price,
				unit,
				DATE(issued_at) AS issued_at,
				company_name,
				address
			FROM candidates
			GROUP BY
				DATE(issued_at),
				product_name,
				cnpj
			ORDER BY
				DATE(issued_at) DESC,
				product_name ASC,
				cnpj ASC
			LIMIT ${safeLimit} OFFSET ${safeOffset};	
		`;

		// Explicações do ultimo select:
		/**
		 * - + HASH_JOIN(it, n) LEADING(it) MAX_EXECUTION_TIME(${maxExecutionTime})
		 * Define a estratégia de junção entre as tabelas, prioriza nfce_items na execução 
		 * e estabelece um tempo máximo para a consulta.
		 * 
		 * - SUBSTRING_INDEX(GROUP_CONCAT(unit_price ORDER BY issued_at DESC), ',', 1) AS unit_price:
		 * 
		 *   caso o preço mudar no dia pega o mais recente.
		 * - DATE(issued_at) AS issued_at: evitar vazar a hora da compra para o frontend
		 * 
		 * - GROUP BY do DATE(issued_at): Ignorar horas, minutos, segundos... Para o agrupamento
		 */

		const [rows] = await db.execute(sql, params);
		//// DEBUG de SQL
		//this.#showSQLDebug(sql, params);

		return rows;
	}

	//
	//
	//
	/**
	 * Retorna uma lista de produtos paginados. 
	 * - Ordem: Do mais recente para o menos recente
	 * - Agrupamento: Agrupa por estabelecimento, deixando o preço mais recente como dominante, ou seja,
	 * se o preço for trocado no dia ele pega o mais recente, e esse agrupamento serve para evitar do mesmo dia
	 * ter vários produtos iguais ou com preços diferentes.
	 */
	async findProducts({ uf, city, filter, page = 1, limit = 10 }) {

		// FOR UPDATE não é usado nessas consultas, pois elas não são críticas ao ponto do usuário
		// conseguir burlar o sistema para conseguir mais gifts.

		if (uf == null) throw new BadRequestError('uf é nulo.')
		if (city == null) throw new BadRequestError('city é nulo.')
		if (filter == null) throw new BadRequestError('filter é nulo.')

		// pesquisa por código de barras
		if (utilsIsValidGTIN(filter)) {
			return await this.#findProductsByGtin({
				uf, city, filter, page, limit
			})
		}

		// CC
		// busca textual que combina com o GTINs correspondentes nas buscas encontradas
		return await this.#findProductsByName({
			uf, city, filter, page, limit
		})
	}


	//
	//
	//
	#showSQLDebug(sql, params) {
		const debugSql = sql.replace(/\?/g, () => {
			const val = params.shift();
			return typeof val === 'string' ? `'${val}'` : val;
		});
		console.log("--- SQL PARA TESTE ---");
		console.log(debugSql);
		console.log("----------------------");
	}
}

module.exports = new NfceRepository();