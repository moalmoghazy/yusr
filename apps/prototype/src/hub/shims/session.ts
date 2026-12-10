import { DomainError, permissionsFor, type Permission, type Role } from '@yusr/core';
import type { AdminClient } from '@yusr/sdk';
import { textFor } from '@yusr/ui';
import { backend } from '../../app/backend';
import { hubState } from '../state';

/** Stands in for apps/admin/src/lib/session.ts: the prototype's persona instead of a signed-in cookie. */
export interface Staff {
  token: string;
  claims: { sub: string; name: string; roles: Role[]; mfa: boolean; exp: number };
  permissions: ReadonlySet<Permission>;
}

const persona = () => {
  if (!hubState.persona) throw new Error('hub page rendered without a persona');
  return hubState.persona;
};

export async function currentStaff(): Promise<Staff> {
  const who = persona();
  const roles = [...who.roles] as Role[];
  return { token: 'prototype', claims: { sub: who.id, name: who.name, roles, mfa: true, exp: 0 }, permissions: permissionsFor(roles) };
}

export async function adminApi(): Promise<AdminClient> {
  return backend.admin(persona());
}

export type ActionResult = { ok: boolean; message: string } | null;

export async function attempt(run: () => Promise<unknown>, success: string, explain?: (error: never) => string | undefined): Promise<ActionResult> {
  const { t } = textFor(hubState.locale);
  try {
    await run();
    return { ok: true, message: success };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, message: explain?.(error as never) ?? t(`errors.${error.code}`) };
    console.error(error);
    return { ok: false, message: t('errors.generic') };
  }
}
