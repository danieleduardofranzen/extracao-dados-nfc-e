function utilsStringToNumber(value) {
	if (!value) return 0;
	return Number(value.replace(".", "").replace(",", "."));
}

module.exports = utilsStringToNumber;