let video = null;
let canvas = null;

let detector = null;
let detecting = false;
let currentStream = null;

function _isValidGTIN(gtin) {
	if (gtin == null) {
		return false;
	}

	// 1. Verifica se contém apenas números e tem tamanho padrão (8, 12, 13 ou 14)
	if (!/^\d{8,14}$/.test(gtin) || [9, 10, 11].includes(gtin.length)) {
		return false;
	}

	// 2. O algoritmo GS1:
	// Pega o dígito verificador (último dígito)
	const checkDigit = parseInt(gtin.slice(-1));
	// Pega o corpo do código (todos menos o último) e inverte
	const data = gtin.slice(0, -1).split('').reverse();

	let sum = 0;
	for (let i = 0; i < data.length; i++) {
		const num = parseInt(data[i]);
		// Multiplica por 3 na posição "par" (index 0, 2...) e por 1 na "ímpar" (1, 3...)
		// Isso porque invertemos a string; o peso 3 é sempre para o dígito à esquerda do Checksum.
		sum += (i % 2 === 0) ? num * 3 : num;
	}

	const calculatedCheckDigit = (10 - (sum % 10)) % 10;

	return checkDigit === calculatedCheckDigit;
}

function _initCameraElements() {
	video = document.getElementById("raw-camera-template-video");
	canvas = document.getElementById("raw-camera-template-canvas");

	if (!video || !canvas) {
		console.error("Elementos da câmera não encontrados no DOM");
		return false;
	}

	return true;
}

async function _detectLoop(onQrcodeDetect, onBarcodeDetect) {
	if (!detecting) return;

	try {
		// PROTEÇÃO CONTRA ERRO DE ESTADO
		if (
			video &&
			video.readyState >= 2 &&
			video.videoWidth > 0 &&
			video.videoHeight > 0
		) {
			const barcodes = await detector.detect(video);

			if (barcodes.length > 0) {
				barcodes.forEach((code) => {
					if (code.format === "qr_code" && onQrcodeDetect) {
						globalStopCamera();
						onQrcodeDetect(code.rawValue, code);
					} else if (_isValidGTIN(code.rawValue) && onBarcodeDetect) {
						globalStopCamera();
						onBarcodeDetect?.(code.rawValue, code);
					}
				});
			}
		}
	} catch (err) {
		console.error("Erro detectando código:", err);
	}

	if (detecting) {
		requestAnimationFrame(() =>
			_detectLoop(onQrcodeDetect, onBarcodeDetect)
		);
	}
}

//
// 
//
async function globalStartCamera(onQrcodeDetect = null, onBarcodeDetect = null) {
	// fecha qualquer stream anterior
	globalStopCamera();

	if (!video || !canvas) {
		const ok = _initCameraElements();
		if (!ok) return;
	}

	try {
		currentStream = await navigator.mediaDevices.getUserMedia({
			video: { facingMode: "environment" },
		});

		video.srcObject = currentStream;

		video.onloadedmetadata = () => {
			video.play();

			if ("BarcodeDetector" in window) {
				detector = new BarcodeDetector({
					formats: [
						"qr_code",
						"ean_13",
						"ean_8",
						"upc_a",
						"upc_e",
						"itf",
						"code_128",
						"code_39",
						"codabar"
					],
				});

				detecting = true;
				_detectLoop(onQrcodeDetect, onBarcodeDetect);
			}
		};

	} catch (err) {
		console.error("Erro ao acessar câmera:", err);
	}
}

//
// 
//
function globalStopCamera() {
	detecting = false;
	detector = null;

	try {
		if (currentStream) {
			currentStream.getTracks().forEach(track => track.stop());
			currentStream = null;
		}

		if (video) {
			video.pause();
			video.srcObject = null;
			video.load();
		}

		// kill extra (garantia total)
		navigator.mediaDevices.getUserMedia({ video: true })
			.then(stream => stream.getTracks().forEach(t => t.stop()))
			.catch(() => { });

	} catch (err) {
		console.error("Erro ao parar câmera:", err);
	}
}

//
// 
//
function globalTakePicture() {
	if (!video || !canvas) return;

	const context = canvas.getContext("2d");

	canvas.width = video.videoWidth;
	canvas.height = video.videoHeight;

	context.drawImage(video, 0, 0, canvas.width, canvas.height);

	const base64 = canvas.toDataURL("image/jpeg", 0.7);
	globalStopCamera();
	return base64;
}