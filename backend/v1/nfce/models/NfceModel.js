const utilsHash = require("../../../utils/utilsHash");
const utilsNormalizeText = require("../../../utils/utilsNormalizeText");
const NfceItemModel = require("./NfceItemModel");

class NfceModel {

	constructor({
		company,
		cnpj,
		address,
		accessKey,
		issuedAt,
		items,
		city,
		uf
	}) {
 
		if(company == null) throw new Error('company is required');
		if(cnpj == null) throw new Error('cnpj is required');
		if(address == null) throw new Error('address is required');
		if(accessKey == null) throw new Error('accessKey is required');
		if(issuedAt == null) throw new Error('issuedAt is required');

		if (!Array.isArray(items) || items.length === 0) {
			throw new TypeError('items must be a non-empty array');
		}

		// Validando tipo dos itens
		if (!items.every(item => item instanceof NfceItemModel)) {
			throw new TypeError('all items must be instances of NfceItemModel');
		}

		if(city == null) throw new Error('city is required');
		if(uf == null) throw new Error('uf is required');

		this.company = utilsNormalizeText(company);
		this.cnpj = cnpj.replace(/\D/g, '');
		this.address = utilsNormalizeText(address);
		this.accessKey = utilsHash(accessKey);// para evitar a identificacao da nota, a chave de acesso recebe um hash
		this.issuedAt = issuedAt;
		this.items = items;
		this.city = utilsNormalizeText(city);
		this.uf = utilsNormalizeText(uf);
	}
}

module.exports = NfceModel;