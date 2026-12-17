import { useId, useState } from 'react';
import { RadioGroup, Switch as RSwitch } from 'radix-ui';
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils.js';

const control = 'w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink transition-colors placeholder:text-muted/70 hover:border-muted/50 aria-invalid:border-danger';

export function Field({ label, hint, error, className, children }) {
  const id = useId();
  const described = cn(hint && `${id}-h`, error && `${id}-e`) || undefined;
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {hint && !error && <p id={`${id}-h`} className="text-sm text-muted">{hint}</p>}
      {error && <p id={`${id}-e`} role="alert" className="flex items-center gap-1.5 text-sm font-medium text-danger"><CircleAlert className="size-4 shrink-0" />{error}</p>}
    </div>
  );
}

export const Input = ({ label, hint, error, className, ...p }) => (
  <Field {...{ label, hint, error, className }}>{(a) => <input {...a} {...p} className={cn(control, 'h-12')} />}</Field>
);
export const Textarea = ({ label, hint, error, className, ...p }) => (
  <Field {...{ label, hint, error, className }}>{(a) => <textarea rows={3} {...a} {...p} className={cn(control, 'py-3')} />}</Field>
);
export const Select = ({ label, hint, error, className, children, ...p }) => (
  <Field {...{ label, hint, error, className }}>{(a) => <select {...a} {...p} className={cn(control, 'h-12')}>{children}</select>}</Field>
);

export function PasswordInput({ label, hint, error, className, ...p }) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <Field {...{ label, hint, error, className }}>
      {(a) => (
        <div className="relative">
          <input {...a} {...p} type={show ? 'text' : 'password'} className={cn(control, 'h-12 pr-13')} />
          <button type="button" onClick={() => setShow(!show)} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} className="absolute top-0.5 right-0.5 grid size-11 place-items-center text-muted hover:text-ink">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      )}
    </Field>
  );
}

export const CodeInput = ({ label, hint, error, onChange, ...p }) => (
  <Field {...{ label, hint, error }}>
    {(a) => (
      <input
        {...a} {...p}
        inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className={cn(control, 'tabular h-16 text-center font-display text-3xl font-bold tracking-[.45em] placeholder:text-line')}
        placeholder="000000"
      />
    )}
  </Field>
);

/** Radio group drawn as cards. options: [{ value, label, icon }] */
export function RadioCards({ label, value, onChange, options, error, className, name }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className="text-sm font-semibold">{label}</span>
      <RadioGroup.Root aria-labelledby={id} value={value} onValueChange={onChange} className={cn('grid gap-2 sm:grid-cols-3', className)}>
        {options.map(({ value: v, label: text, icon: Icon }, i) => (
          <RadioGroup.Item
            key={v} value={v} name={i === 0 ? name : undefined}
            className="flex min-h-12 items-center gap-2.5 rounded-control border border-line bg-surface px-3.5 py-2.5 text-left text-sm font-semibold transition-colors hover:border-muted/50 data-[state=checked]:border-primary data-[state=checked]:bg-soft data-[state=checked]:text-primary"
          >
            {Icon && <Icon className="size-5 shrink-0" />}{text}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}

export function Switch({ label, hint, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <div><label htmlFor={id} className="font-semibold">{label}</label>{hint && <p className="text-sm text-muted">{hint}</p>}</div>
      <RSwitch.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="relative h-8 w-14 shrink-0 rounded-full bg-muted/40 transition-colors disabled:opacity-50 data-[state=checked]:bg-primary">
        <RSwitch.Thumb className="block size-6 translate-x-1 rounded-full bg-white shadow transition-transform duration-200 data-[state=checked]:translate-x-7" />
      </RSwitch.Root>
    </div>
  );
}

export const FormError = ({ children }) =>
  children ? <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-soft p-3 text-sm font-medium text-danger"><CircleAlert className="mt-0.5 size-4 shrink-0" />{children}</p> : null;
