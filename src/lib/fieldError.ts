// Ties an error message to the box that needs fixing: the box gets an amber outline (aria-invalid),
// the message sits right under it with a small "!" badge, screen readers hear it with the field,
// and the cursor goes back into the box so the guest can fix it straight away.

const errId = (field: HTMLElement) => `${field.id}-err`;

function control(field: HTMLElement): HTMLElement {
  // a fieldset (yes / no choice) focuses its first option
  return field.tagName === 'FIELDSET' ? (field.querySelector('input,select,textarea,button') as HTMLElement) || field : field;
}

export function showFieldError(field: HTMLElement, message: string, after: Element = field) {
  let p = document.getElementById(errId(field));
  if (!p) {
    p = document.createElement('p');
    p.id = errId(field);
    p.className = 'field-err';
    p.setAttribute('role', 'alert');
    after.insertAdjacentElement('afterend', p);
  }
  p.textContent = message;
  field.setAttribute('aria-invalid', 'true');
  const target = control(field);
  const ids = new Set((target.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
  ids.add(p.id);
  target.setAttribute('aria-describedby', [...ids].join(' '));
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export function clearFieldError(field: HTMLElement) {
  const p = document.getElementById(errId(field));
  if (p) p.remove();
  field.removeAttribute('aria-invalid');
  const target = control(field);
  const left = (target.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== errId(field));
  if (left.length) target.setAttribute('aria-describedby', left.join(' '));
  else target.removeAttribute('aria-describedby');
}

export function clearFieldErrors(form: HTMLElement) {
  form.querySelectorAll<HTMLElement>('[aria-invalid="true"]').forEach(clearFieldError);
}
