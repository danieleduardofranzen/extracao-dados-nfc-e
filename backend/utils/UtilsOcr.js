const axios = require('axios');
class UtilsOcr {
	static #OCR_SPACE_KEY = process.env.OCR_SPACE_KEY;
	static async base64ToText(base64Image) {
		try {
			const response = await axios.post('http://api.ocr.space/parse/image',
				new URLSearchParams({
					apikey: this.#OCR_SPACE_KEY,
					base64Image,
					language: 'por', // se ocr 2
					isOverlayRequired: false, // se ocr 2
					OCREngine: '2', // Define o OCR Engine 2
					scale: true,
					detectOrientation: true
				}).toString(), {
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				timeout: 25000 // timeout de 25 segundos
			});
			return response.data.ParsedResults?.[0]?.ParsedText ?? '';
		} catch (error) {
			console.error('Erro ao processar a imagem:', error);
		}
		return '';
	}
}
module.exports = UtilsOcr;