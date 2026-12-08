
// Mudar o titulo da navbar
//
//
//
function globalNavSetTitle(title) {
	const element = document.getElementById("nav-template-p");
	if (!element) {
		throw new Error("element is null");
	}

	element.innerText = title;
}