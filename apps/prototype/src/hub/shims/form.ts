/** apps/admin/src/lib/form.ts, except that ids are the demo data's own (not UUIDs). */
export const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();

export function formId(form: FormData, name: string): string | null {
  const value = text(form, name);
  return /^[\w-]{1,80}$/.test(value) ? value : null;
}
