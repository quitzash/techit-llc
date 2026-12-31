const menu = document.querySelector('.menu-toggle');
const links = document.querySelector('.nav-links');
function closeMenu() {
  menu?.setAttribute('aria-expanded', 'false');
  links?.classList.remove('is-open');
}
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  links?.classList.toggle('is-open', open);
});
links?.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.nav')) closeMenu();
});
const form = document.querySelector('#contact-form');
if (form) {
  const status = form.querySelector('.form-status');
  const sent = new URLSearchParams(location.search).get('sent');
  if (sent) status.textContent = sent === 'success' ? form.dataset.success : form.dataset.error;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    const label = form.querySelector('.submit-label');
    const original = label.textContent;
    submit.disabled = true;
    label.textContent = form.dataset.sending;
    status.textContent = '';
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || !(await response.json()).ok) throw new Error('Message not delivered');
      status.textContent = form.dataset.success;
      form.reset();
    } catch {
      status.textContent = form.dataset.error;
    } finally {
      submit.disabled = false;
      label.textContent = original;
    }
  });
}
