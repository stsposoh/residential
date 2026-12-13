/**
 * @file: form.ts
 * @description: Book a viewing: field validation with messages that name the problem and the fix, then (no backend) the fields step away and "See you soon" is written by the pen
 * @dependencies: gsap, ./reveal (script write-on), index.html (.form, .field__error, .form__success), page.css (.form)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { buildScript } from './reveal';

type Field = HTMLInputElement | HTMLSelectElement;

const WRITE_SECONDS = 1.8;
const MIN_PHONE_DIGITS = 7;

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** The message for a field's current value, or an empty string when it is fine. */
const check = (field: Field): string => {
  const value = field.value.trim();
  switch (field.name) {
    case 'name':
      return value ? '' : 'Please enter your name.';
    case 'phone':
      if (!value) return 'Please enter a phone number so we can confirm your visit.';
      return value.replace(/\D/g, '').length >= MIN_PHONE_DIGITS ? '' : 'This number looks too short. Check it and try again.';
    case 'email':
      if (!value) return 'Please enter your email.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter an email like name@example.com.';
    case 'date':
      return !value || value >= today() ? '' : 'Choose today or a later date.';
    case 'consent':
      return (field as HTMLInputElement).checked ? '' : 'Please agree, so we can contact you about the viewing.';
    default:
      return '';
  }
};

export const initForm = ({ animate }: { animate: boolean }): void => {
  const form = document.querySelector<HTMLFormElement>('.form');
  const success = form?.querySelector<HTMLElement>('.form__success');
  const signature = success?.querySelector<HTMLElement>('.form__signature');
  const note = success?.querySelector<HTMLElement>('.form__note');
  if (!form || !success || !signature || !note) return;

  form.noValidate = true;
  const date = form.querySelector<HTMLInputElement>('input[type="date"]');
  if (date) date.min = today();
  const fields = [...form.querySelectorAll<Field>('input, select')];

  const show = (field: Field) => {
    const message = check(field);
    const error = document.getElementById(`${field.id}-error`);
    if (error) error.textContent = message;
    field.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  };

  // once a field has been flagged, it clears as soon as it is fixed
  form.addEventListener('input', (event) => {
    const field = event.target as Field;
    if (field.getAttribute('aria-invalid') === 'true') show(field);
  });
  form.addEventListener('change', (event) => {
    const field = event.target as Field;
    if (field.getAttribute('aria-invalid') === 'true') show(field);
  });

  let sent = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (sent) return;
    const invalid = fields.filter((field) => !show(field));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }
    sent = true;
    const name = (form.elements.namedItem('name') as HTMLInputElement).value.trim().split(/\s+/)[0];
    note.textContent = `Thank you, ${name}. We will confirm your time within a working day.`;
    const rest = [...form.children].filter((child) => child !== success);

    const reveal = () => {
      rest.forEach((child) => ((child as HTMLElement).hidden = true));
      success.hidden = false;
      success.focus({ preventScroll: true });
      if (!animate) return;
      const strokes = buildScript(signature) ?? [];
      const timeline = gsap.timeline();
      const total = strokes.reduce((sum, { share }) => sum + share, 0) || 1;
      let at = 0;
      strokes.forEach(({ path, share }) => {
        const seconds = (WRITE_SECONDS * share) / total;
        timeline.to(path, { strokeDashoffset: 0, duration: seconds, ease: 'none' }, at);
        at += seconds;
      });
      timeline.from(note, { opacity: 0, y: 12, duration: 0.6, ease: 'power2.out' }, at - 0.3);
    };

    if (!animate) {
      reveal();
      return;
    }
    gsap.to(rest, { opacity: 0, y: -12, duration: 0.45, stagger: 0.04, ease: 'power2.in', onComplete: reveal });
  });
};
