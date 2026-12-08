module.exports = async function utilsSleep(ms) {
	return new Promise(resolve => setTimeout(resolve, ms));
}