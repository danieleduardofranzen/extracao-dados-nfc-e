module.exports = function parseDateBR(dateStr) {
	if (!dateStr) return null;
	const [d, m, rest] = dateStr.split('/');
	const [y, time] = rest.split(' ');
	return `${y}-${m}-${d} ${time}`;
}