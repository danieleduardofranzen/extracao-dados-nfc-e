/**
 * Valida se uma string é um GTIN válido usando o cálculo de dígito verificador GS1.
 * @param {string} gtin 
 * @returns {boolean}
 */
module.exports = function utilsIsValidGTIN(gtin) {
	if (gtin == null) {
		return false;
	}

	// 1. Verifica se contém apenas números e tem tamanho padrão (8, 12, 13 ou 14)
	if (!/^\d{8,14}$/.test(gtin) || [9, 10, 11].includes(gtin.length)) {
		return false;
	}

	// 2. O algoritmo GS1:
	// Pega o dígito verificador (último dígito)
	const checkDigit = parseInt(gtin.slice(-1));
	// Pega o corpo do código (todos menos o último) e inverte
	const data = gtin.slice(0, -1).split('').reverse();

	let sum = 0;
	for (let i = 0; i < data.length; i++) {
		const num = parseInt(data[i]);
		// Multiplica por 3 na posição "par" (index 0, 2...) e por 1 na "ímpar" (1, 3...)
		// Isso porque invertemos a string; o peso 3 é sempre para o dígito à esquerda do Checksum.
		sum += (i % 2 === 0) ? num * 3 : num;
	}

	const calculatedCheckDigit = (10 - (sum % 10)) % 10;

	return checkDigit === calculatedCheckDigit;
}