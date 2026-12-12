export interface ToastMessage {
  id: number;
  text: string;
}

const TOAST_EVENT = "camp-it:toast";
let nextId = 1;

export function showToast(text: string): void {
  const detail: ToastMessage = { id: nextId++, text };
  window.dispatchEvent(new CustomEvent<ToastMessage>(TOAST_EVENT, { detail }));
}

export function onToast(listener: (toast: ToastMessage) => void): () => void {
  function handler(e: Event) {
    const custom = e as CustomEvent<ToastMessage>;
    if (custom.detail) listener(custom.detail);
  }
  window.addEventListener(TOAST_EVENT, handler);
  return () => window.removeEventListener(TOAST_EVENT, handler);
}
