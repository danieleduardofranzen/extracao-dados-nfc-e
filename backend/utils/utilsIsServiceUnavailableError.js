module.exports = function utilsIsServiceUnavailableError(error) {
	if (!error || !error.code || !error.message) return false;
	return error.message.includes('Queue limit') ||
		error.code === 'ER_CON_COUNT_ERROR' ||
		error.code === 'PROTOCOL_CONNECTION_LOST'
}