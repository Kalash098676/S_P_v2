import { useCallback, useState } from 'react';
import { errorText, fieldText } from '@/lib/errors.js';

/**
 * Small form state helper. Server field errors attach to their inputs;
 * everything else (network, permissions) becomes one message for the form.
 */
export function useForm(initial, onSubmit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);

  const bind = (name) => ({
    name,
    value: values[name] ?? '',
    error: fieldText(errors[name]),
    onChange: (e) => set(name, e.target.value),
  });

  const submit = async (e) => {
    e?.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrors({});
    setFormError('');
    try {
      await onSubmit(values);
    } catch (err) {
      const fields = {};
      for (const [k, v] of Object.entries(err.fields ?? {})) fields[k.split('.')[0]] ??= v;
      setErrors(fields);
      setFormError(errorText(err));
      const first = Object.keys(fields)[0];
      if (first) requestAnimationFrame(() => document.querySelector(`[name="${first}"]`)?.focus());
    } finally {
      setSubmitting(false);
    }
  };
  return { values, set, setValues, errors, formError, setFormError, submitting, submit, bind };
}

/** Drops empty optional inputs so the API sees them as missing. */
export const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null));
