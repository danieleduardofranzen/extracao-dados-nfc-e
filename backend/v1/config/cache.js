const NodeCache = require("node-cache");

const cache = new NodeCache({
	stdTTL: 15,
	checkperiod: 30,
});

module.exports = cache;