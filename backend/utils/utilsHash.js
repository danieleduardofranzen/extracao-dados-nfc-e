const crypto = require("crypto");
const PEPPER = process.env.HASH_PEPPER_KEY;
function _isHash(valor) {
	return (Buffer.isBuffer(valor) && valor.length === 32) || (typeof valor === "string" && /^[a-f0-9]{64}$/i.test(valor));
}
module.exports = function utilsHash(valor) {
	if (_isHash(valor)) return valor; // evita fazer varias vezes o próprio hash
	return crypto.createHash("sha256").update(valor + PEPPER).digest();
}