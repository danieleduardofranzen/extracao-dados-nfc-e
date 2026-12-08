const BadRequestError = require("../../../errors/BadRequestError");
const InternalServerError = require("../../../errors/InternalServerError");
const utilsIsValidGTIN = require("../../../utils/utilsIsValidGTIN");
const utilsNormalizeText = require("../../../utils/utilsNormalizeText");
const UtilsOcr = require("../../../utils/UtilsOcr");

function _extractPreviousToken(text, index) {
	let end = index - 1;
	while (end >= 0 && text[end] === ' ') end--;
	let start = end;
	while (start >= 0 && text[start] !== ' ') start--;
	return text.slice(start + 1, end + 1);
}

module.exports = async function processOCREnrichmentNormalization(base64Picture, nfceItems) {

	if (base64Picture == null) { throw new InternalServerError('base64Picture is null') }
	if (nfceItems == null) { throw new InternalServerError('nfceItems is null') }

	const rawText = await UtilsOcr.base64ToText(base64Picture); // API devolve o texto
	if (!rawText) throw new BadRequestError('Falha na extração de texto.');
	const cleanText = utilsNormalizeText(rawText.replace(/[\n\r\s]+/g, ' '));
	const results = [];

	let cursor = 0;

	for (const item of nfceItems) {
		const nameIndex = cleanText.indexOf(item.product_name, cursor);
		if (nameIndex === -1) continue;
		const foundGtin = _extractPreviousToken(cleanText, nameIndex);
		if (utilsIsValidGTIN(foundGtin)) { results.push({ id: item.id, gtin: foundGtin }) }
		cursor = nameIndex + item.product_name.length;
	}

	return results;
}