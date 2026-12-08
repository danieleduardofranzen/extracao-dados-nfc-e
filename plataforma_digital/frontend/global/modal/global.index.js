let _modalOnDeny = null;

function _modalTemplateBackgroundClick(e) {
	if (e.target === e.currentTarget) {
		if (_modalOnDeny) {
			_modalOnDeny();
		}
		globalCloseModal();
	}
}

function _getModal() {
	const element = document.querySelector("#modal-template > div");
	if (!element) throw new Error("modal container not found");
	return element;
}

function _getModalTitle() {
	const element = document.getElementById("modal-template-h1");
	if (!element) throw new Error("title not found");
	return element;
}

function _getModalText() {
	const element = document.getElementById("modal-template-p");
	if (!element) throw new Error("text not found");
	return element;
}

function _getModalButtonDeny() {
	const element = document.getElementById("modal-template-button-deny");
	if (!element) throw new Error("deny button not found");
	return element;
}

function _getModalButtonAccept() {
	const element = document.getElementById("modal-template-button-accept");
	if (!element) throw new Error("accept button not found");
	return element;
}

//
// OPEN
//
function globalOpenModal({ title, text, onAccept, onDeny, showAcceptButton = true, showDenyButton = true }) {
	const modal = _getModal();
	modal.style.display = "flex";

	const modalTitle = _getModalTitle();
	if (title) modalTitle.innerText = title;

	const modalText = _getModalText();
	if (text) modalText.innerText = text;

	const modalButtonAccept = _getModalButtonAccept();
	const modalButtonDeny = _getModalButtonDeny();

	// salva onDeny global (pra clique no fundo)
	_modalOnDeny = onDeny || null;

	// limpa eventos antigos (evita duplicação)
	modalButtonAccept.replaceWith(modalButtonAccept.cloneNode(true));
	modalButtonDeny.replaceWith(modalButtonDeny.cloneNode(true));

	const newAccept = _getModalButtonAccept();
	const newDeny = _getModalButtonDeny();

	// ACCEPT
	newAccept.style.display = onAccept && showAcceptButton ? "block" : "none";
	if (onAccept) {
		newAccept.onclick = () => {
			onAccept();
			globalCloseModal();
		};
	}

	// DENY
	newDeny.style.display = onDeny && showDenyButton ? "block" : "none";
	if (onDeny) {
		newDeny.onclick = () => {
			onDeny();
			globalCloseModal();
		};
	}
}

//
// CLOSE
//
function globalCloseModal() {
	const modal = _getModal();
	modal.style.display = "none";

	// limpa referência (boa prática)
	_modalOnDeny = null;
}