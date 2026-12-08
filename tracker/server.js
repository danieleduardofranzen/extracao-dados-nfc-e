const fastify = require('fastify')({ trustProxy: true });
let inventory = {};

// Função auxiliar para gerenciar os 30 slots cíclicos
const recordEvent = (list, eventName) => {
	const timestamp = new Date().toLocaleTimeString('pt-BR', {
		timeZone: 'America/Sao_Paulo'
	});
	list.push(`${eventName} at ${timestamp}`);
	if (list.length > 30) list.shift();
};

fastify.post('/healthCheck', async (request, reply) => {
	const { nome, uso } = request.body;
	const ip = request.ip;

	if (!nome || uso === undefined) return reply.code(400).send();

	inventory[ip] ??= {};
	if (!inventory[ip][nome]) {
		inventory[ip][nome] = {
			usage: 0,
			lastSeen: 0,
			history: [],
			criticalHistory: [],
			isCurrentlyOffline: false
		};
	}

	const unit = inventory[ip][nome];
	unit.usage = uso;
	unit.lastSeen = Date.now();

	// Se estava offline e agora voltou, registra a volta
	if (unit.isCurrentlyOffline) {
		unit.isCurrentlyOffline = false;
		recordEvent(unit.history, "ONLINE");
	}

	if (uso > 80) {
		const timestamp = new Date().toLocaleTimeString('pt-BR', {
			timeZone: 'America/Sao_Paulo'
		});
		if (unit.criticalHistory[unit.criticalHistory.length - 1]?.split(' ')[2] !== timestamp) {
			unit.criticalHistory.push(timestamp);
			if (unit.criticalHistory.length > 30) unit.criticalHistory.shift();
		}
	}

	return reply.code(201).send('OK');
});

fastify.get('/status', async (_, reply) => {
	const now = Date.now();

	const html = Object.entries(inventory).map(([ip, units]) => `
        <h2 class="host">Host: ${ip}</h2>
        <div class="grid">
            ${Object.entries(units).map(([name, data]) => {
		const secondsIdle = Math.floor((now - data.lastSeen) / 1000);
		const isOff = secondsIdle > 30;

		// Só registra Offline uma vez (na transição)
		if (isOff && !data.isCurrentlyOffline) {
			data.isCurrentlyOffline = true;
			recordEvent(data.history, "OFFLINE");
		}

		const status = isOff ? 'off' : (data.usage > 80 ? 'crit' : 'on');

		return `
            <div class="card ${status}">
                <div class="row"><b>${name}</b> <span>${status.toUpperCase()}</span></div>
                <div class="val">${isOff ? '--' : data.usage}%</div>
                <div class="history">
                    <div class="log-col">
                        <strong>ACTIVITY (Last 5)</strong>
                        ${data.history.slice(-5).reverse().map(t => `<span>${t}</span>`).join('') || '-'}
                    </div>
                    <div class="log-col">
                        <strong>CRITICAL</strong>
                        ${data.criticalHistory.slice(-5).reverse().map(t => `<span>${t}</span>`).join('') || '-'}
                    </div>
                </div>
            </div>`;
	}).join('')}
        </div>
    `).join('');

	reply.type('text/html').send(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8"><meta http-equiv="refresh" content="5">
            <style>
                body { font: 13px "Inter", sans-serif; background: #0f172a; color: #f8fafc; padding: 20px; }
                .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 15px; }
                .card { background: #1e293b; padding: 15px; border-radius: 8px; border-top: 4px solid #22c55e; }
                .row { display: flex; justify-content: space-between; margin-bottom: 5px; }
                .val { font-size: 32px; font-weight: bold; margin-bottom: 10px; }
                .history { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 10px; border-top: 1px solid #334155; padding-top: 10px; }
                .log-col { display: flex; flex-direction: column; font-size: 10px; color: #94a3b8; }
                .log-col strong { font-size: 9px; color: #64748b; margin-bottom: 4px; text-transform: uppercase; }
                .host { color: #64748b; margin: 30px 0 10px; border-bottom: 1px solid #334155; }
                .crit { border-color: #ef4444; }
                .off { border-color: #64748b; opacity: 0.7; }
            </style>
        </head>
        <body>
            <h1>System Monitor</h1>
            ${html || 'Waiting for containers...'}
        </body>
        </html>
    `);
});

fastify.listen({ port: 2222, host: '0.0.0.0' });