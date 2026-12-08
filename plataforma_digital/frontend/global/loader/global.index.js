function _getLoader() {
	const element = document.querySelector("#loader-template > div");
	if (!element) throw new Error("loader container not found");
	return element;
}

function _getLoaderText() {
	const element = document.getElementById("loader-template-text");
	if (!element) throw new Error("loader text not found");
	return element;
}

//
// OPEN
//
function globalOpenLoader(text = "Carregando...") {
	const loader = _getLoader();
	loader.style.display = "flex";

	const loaderText = _getLoaderText();
	loaderText.innerText = text || "";
}

//
// CLOSE
//
function globalCloseLoader() {
	const loader = _getLoader();
	loader.style.display = "none";
}