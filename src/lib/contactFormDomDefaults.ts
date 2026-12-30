import type { ContactFormInput } from '@/lib/contactFormSchema';
import { operationTypes } from '@/types/content';

const EMPTY: ContactFormInput = {
  fullName: '',
  company: '',
  email: '',
  phone: '',
  operation: '',
  locality: '',
  operationActiveDuringCount: '',
  message: '(Formulario reducido: sin mensaje del usuario)',
  honeypot: '',
};

function readInput(root: ParentNode, autocomplete: string): string {
  const el = root.querySelector(`input[autocomplete="${autocomplete}"]`) as HTMLInputElement | null;
  return el?.value?.trim() ?? '';
}

/** Conserva texto escrito en el HTML prerenderizado antes de que react-hook-form tome el control. */
export function readContactFormDefaultsFromDom(): ContactFormInput {
  if (typeof document === 'undefined') return EMPTY;
  const root = document.getElementById('contacto');
  if (!root) return EMPTY;

  const operationFromHidden = root.querySelector('input[name="operation"]') as HTMLInputElement | null;
  const operationCombobox = root.querySelector(
    'input[aria-label="Tipo de operación"], input[placeholder="Elegí una opción"]',
  ) as HTMLInputElement | null;
  const operationRaw =
    operationFromHidden?.value?.trim() || operationCombobox?.value?.trim() || '';
  const operation = (operationTypes as readonly string[]).includes(operationRaw) ? operationRaw : '';

  return {
    ...EMPTY,
    fullName: readInput(root, 'name'),
    company: readInput(root, 'organization'),
    email: readInput(root, 'email'),
    phone: readInput(root, 'tel'),
    operation,
    locality: readInput(root, 'address-level2') || readInput(root, 'address-level1'),
  };
}