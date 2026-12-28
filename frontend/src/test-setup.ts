// O primeiro teste de cada arquivo compila os componentes e passa de 5s em máquinas mais lentas.
vi.setConfig({ testTimeout: 20000 });

// Os testes rodam em português (o jsdom diz que o navegador está em inglês).
beforeEach(() => {
  localStorage.setItem('kliq.lang', 'pt');
});

// O jsdom não implementa <dialog> modal, URL de blob nem rolagem.
const dialog = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void };
dialog.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
dialog.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute('open');
};
URL.createObjectURL ??= () => 'blob:teste';
URL.revokeObjectURL ??= () => {};
window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};
