const utilsNormalizeText = require("../../../utils/utilsNormalizeText");
const utilsStringToNumber = require("../../../utils/utilsStringToNumber");

class NfceItemModel {
	constructor({ name, ncm, quantity, unit, unitPrice }) {

		if (name == null) throw new Error('name is required');
		if (ncm == null) throw new Error('ncm is required');
		if (quantity == null) throw new Error('quantity is required');
		if (unit == null) throw new Error('unit is required');
		if (unitPrice == null) throw new Error('unitPrice is required');
	
		this.name = utilsNormalizeText(name);
		this.ncm = ncm;
		this.quantity = utilsStringToNumber(quantity);
		this.unit = utilsNormalizeText(unit);
		this.unitPrice = utilsStringToNumber(unitPrice);
	}
}

module.exports = NfceItemModel;