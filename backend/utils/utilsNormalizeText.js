module.exports = function utilsNormalizeText(text) {
	return (text || "")
		.normalize("NFD")// separa os caracteres acentuados
		.replace(/[\u0300-\u036f]/g, "") // remove acentos
		.toUpperCase() // deixa tudo maiúsculo
		.trim(); // remove espaços extras
}