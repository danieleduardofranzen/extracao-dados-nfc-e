class NfceStrategy {
	async process(html) {
		throw new Error("Método process() deve ser implementado");
	}
	supportedState(url) {
		throw new Error("Método supportedState() deve ser implementado");
	}
	brazilianState() {
		throw new Error("Método urlToBrazilianState() deve ser implementado");
	}
}

module.exports = NfceStrategy;