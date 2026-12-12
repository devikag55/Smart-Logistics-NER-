// tiny global toast helper: toast('Saved'), toast('Failed', 'error')
export const toast = (message, type = 'ok') => window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type } }));