/** В jsdom окно `dialog` не открывается. Настоящее окно проверяют сценарии в браузере. */
export function supportDialogs() {
  HTMLDialogElement.prototype.showModal = function open() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.open) return;
    this.open = false;
    // Браузер сообщает о закрытии не сразу, а следующей задачей.
    setTimeout(() => this.dispatchEvent(new Event("close")));
  };
}
