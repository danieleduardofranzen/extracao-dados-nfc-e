const { uuidv7obj } = require('uuidv7');

class UtilsUuid {

	static generateBinary() {
		return uuidv7obj().bytes;
	}

	static toString(input) {
		if (!input) return null;

		let hex = "";

		// 1. Uint8Array ou Buffer
		if (input instanceof Uint8Array || Buffer.isBuffer(input)) {
			hex = Buffer.from(input).toString('hex');
		}
		// 2. Formato de retorno do MySQL/TiDB {type: 'Buffer', data: []}
		else if (input.type === 'Buffer' && Array.isArray(input.data)) {
			hex = Buffer.from(input.data).toString('hex');
		}
		// 3. String (remove hifens se existirem)
		else if (typeof input === 'string') {
			hex = input.replace(/-/g, '');
		}

		return hex ? hex.toUpperCase() : null;
	}

	static toBinary(input) {
		if (!input) return null;

		if (input instanceof Uint8Array || Buffer.isBuffer(input)) {
			return Buffer.from(input);
		}

		if (typeof input === 'string') {
			return Buffer.from(input.replace(/-/g, ''), 'hex');
		}

		if (input.type === 'Buffer' && Array.isArray(input.data)) {
			return Buffer.from(input.data);
		}

		throw new Error('UUID inválido para conversão');
	}

	static convertBuffersToHex(obj) {
		if (obj == null) return obj;

		if (obj instanceof Date) {
			return obj.toISOString();
		}

		// Se for qualquer tipo de binário (Buffer, Uint8Array ou objeto de Buffer do banco)
		if (Buffer.isBuffer(obj) ||
			obj instanceof Uint8Array ||
			(obj.type === 'Buffer' && Array.isArray(obj.data))) {
			return this.toString(obj); // Usa o toString que já remove hifens e faz UpperCase
		}

		if (Array.isArray(obj)) {
			return obj.map(item => this.convertBuffersToHex(item));
		}

		if (typeof obj === 'object') {
			const newObj = {};
			for (const key in obj) {
				newObj[key] = this.convertBuffersToHex(obj[key]);
			}
			return newObj;
		}

		return obj;
	}
}

module.exports = UtilsUuid;