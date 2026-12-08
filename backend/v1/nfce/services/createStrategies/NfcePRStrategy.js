
const NfceRepository = require("../../NfceRepository");
const NfceStrategy = require("./NfceStrategy");
const cheerio = require("cheerio");
const NfceModel = require("../../models/NfceModel");
const BrazilianStatesEnum = require("../../../enums/BrazilianStatesEnum");
const NfceItemModel = require("../../models/NfceItemModel");

class NfcePRStrategy extends NfceStrategy {

	#nfceHtmlToNfce(html) {
		const $ = cheerio.load(html);

		const company = $("#u20").text().trim();

		const cnpj = $(".text")
			.first()
			.text()
			.replace("CNPJ:", "")
			.trim();

		const address = $(".text").eq(1).text().replace(/\s+/g, " ").trim();

		const items = [];

		$("#tabResult tr").each((i, el) => {
			items.push(new NfceItemModel({
				name: $(el).find(".txtTit2").text().trim(),
				ncm: $(el).find(".RCod").text().replace(/[^\d]/g, ""),
				quantity: $(el).find(".Rqtd").text().replace("Qtde.:", "").trim(),
				unit: $(el).find(".RUN").text().replace("UN:", "").trim(),
				unitPrice: $(el).find(".RvlUnit").text().replace("Vl. Unit.:", "").trim(),
			}));
		});

		const accessKey = $(".chave").text().replace(/\s+/g, "");

		const infoText = $("h4:contains('Informações gerais da Nota')")
			.parent()
			.text();

		const issuedAt = infoText.match(/Emissão:\s*(.+?)\s*-/)?.[1];


		// pegando qual é a cidade
		const parts = address.split(',').map(p => p.trim()).filter(Boolean);
		const city = parts[parts.length - 2];
		//


		return new NfceModel({
			company,
			cnpj,
			address,
			accessKey,
			issuedAt,
			items,
			city,
			uf: this.brazilianState()
		});
	}
	supportedState(url) {
		try {
			const parsed = new URL(url);

			return parsed.hostname === "www.fazenda.pr.gov.br" // 1. domínio correto
				&& parsed.pathname.startsWith("/nfce/qrcode") // 2. caminho correto
				&& !!parsed.searchParams.get("p"); // 3. parâmetro "p"

		} catch {
			return false;
		}
	}

	brazilianState() { return BrazilianStatesEnum.PR }

	async process(html) {
		const nfcePR = this.#nfceHtmlToNfce(html);
		const uuid = await NfceRepository.insert(nfcePR);
		return { uuid };
	}
}

module.exports = new NfcePRStrategy();