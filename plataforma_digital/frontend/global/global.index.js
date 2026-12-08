const loadedCss = new Set();
let templatesLoaded = 0;

function _resolveCssPath(htmlUrl) {
	const arr = htmlUrl.split('/');
	arr.pop();
	arr.push("global.index.css");
	return arr.join("/");
}

//
//
//
async function globalLoadTemplate({ htmlUrl, targetId, onLoad }) {
	try {
		const cssUrl = _resolveCssPath(htmlUrl);

		if (!loadedCss.has(cssUrl)) {
			const link = document.createElement("link");
			link.rel = "stylesheet";
			link.href = cssUrl;
			document.head.appendChild(link);
			loadedCss.add(cssUrl);
		}

		const res = await fetch(htmlUrl);
		if (!res.ok) throw new Error(`Erro ao carregar ${htmlUrl}`);

		const html = await res.text();

		const temp = document.createElement("div");
		temp.innerHTML = html;

		const template = temp.querySelector(`#${targetId}`);
		if (!template) throw new Error(`Template não encontrado: ${targetId}`);

		const clone = template.content.cloneNode(true);

		const target = document.getElementById(targetId);
		if (!target) throw new Error(`Target não encontrado: ${targetId}`);

		target.appendChild(clone);

		templatesLoaded++;
		onLoad?.();

	} catch (err) {
		console.error("Erro loadTemplate:", err);
	}
}

//
//
//
function globalShowBody(total) {
	if (templatesLoaded >= total) {
		document.body.classList.add('loaded');
	}
}

///////////////////////////////////////////////////// API
const API_PORT = 80
const API_DOMAIN = window.location.hostname
const API_BASE_URL = `http://${window.location.hostname}:${API_PORT}/v1/nfce`;
async function _apiFetch(path, { method = "GET", body, headers = {} } = {}) {
	const res = await fetch(`${API_BASE_URL}${path}`, {
		method,
		headers: {
			"Content-Type": "application/json",
			...headers,
		},
		body: body ? JSON.stringify(body) : undefined,
	});

	let data;

	try {
		data = await res.json();
	} catch {
		data = null;
	}

	if (!res.ok) {
		const message =
			data?.message ||
			data?.error ||
			"Erro na API";

		const err = new Error(message);
		err.status = res.status;
		err.data = data; //  objeto completo

		throw err;
	}
	return data;
}

//
//
//
async function globalCreateNfce(url) {
	return _apiFetch("/", {
		method: "POST",
		body: { url },
	});
}

//
//
//
async function globalEnrichNfce(uuid, base64Picture) {
	return _apiFetch("/", {
		method: "PATCH",
		body: { uuid, base64Picture },
	});
}

//
//
//
async function globalRedeemGift(uuid) {
	return _apiFetch("/giftRedeem/", {
		method: "PATCH",
		body: { uuid },
	});
}

//
//
//
async function globalGetProducts({ uf, city, filter, page }) {
	const params = new URLSearchParams({
		uf,
		city,
		filter,
		page,
	});

	return _apiFetch(`/products/?${params}`);
}


//
//
// 
//Isto é para ser rodado no backend da plataforma é apenas um exemplo no frontend
async function globalPlatformRedeemGift(uuid) {
	let message;
	try {

		const response = await globalRedeemGift(uuid);
		const totalCredits =
			response.receive_gift_1 * 2 + response.receive_gift_2;

		message =
			totalCredits === 0
				? "Você não ganhou nenhum crédito"
				: `Você ganhou ${totalCredits} créditos.`;


		const currentCredits = await globalPlatformMyCredits();
		window.localStorage.setItem('platform_credits', currentCredits + totalCredits)
	} catch (error) {
		message = error.message;
	}
	return {
		message
	};
}

//
//
//
//Isto é para ser rodado no backend da plataforma é apenas um exemplo no frontend
async function globalPlatformMyCredits() {
	return parseInt(window.localStorage.getItem('platform_credits') ?? 0);
}