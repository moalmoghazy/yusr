/**
 * «رسائل المساهمين»: once a case is funded or closed, the team sends everyone who gave to it the latest
 * update, or a thank-you video, on WhatsApp (email when a donor left no number). Registered donors also
 * find it in the app under «آخر تحديثات تبرعاتك». The hub sees how many donors a case has and how many
 * left a WhatsApp number, never who they are. The log is append-only and every message is audited.
 */
import { CONTRIBUTOR_MESSAGE_STATUSES, DomainError, type ContributorCase, type ContributorMessage } from '@yusr/core';
import type { ContributorMessageInput } from '@yusr/core/schemas';
import { primaryRole, requirePermission, type CallContext } from '../common/actor';
import type { Clock } from '../common/clock';
import type { IdGenerator } from '../common/ids';
import type { Database, Tx } from '../db/ports';
import type { CaseRow, ContributorMessageRow } from '../db/rows';

export interface ContributorMessagesDeps {
  db: Database;
  clock: Clock;
  ids: IdGenerator;
}

const BOARD_LIMIT = 500;

const finished = (status: CaseRow['status']): status is ContributorCase['status'] => (CONTRIBUTOR_MESSAGE_STATUSES as readonly string[]).includes(status);

export class ContributorMessagesService {
  constructor(private readonly deps: ContributorMessagesDeps) {}

  /** Every funded and closed case, newest first, with its donor counts and what they were sent. */
  async board(context: CallContext): Promise<ContributorCase[]> {
    requirePermission(context.actor, 'cases:read');
    const { db } = this.deps;
    const cases: CaseRow[] = [];
    let cursor: string | null = null;
    do {
      const page = await db.read.cases.search({ statuses: CONTRIBUTOR_MESSAGE_STATUSES, sort: 'newest', limit: 50, cursor });
      cases.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor && cases.length < BOARD_LIMIT);
    const rows = await db.read.cases.contributorMessages(cases.map((item) => item.id));
    const names = await this.names(db.read, rows);
    return Promise.all(
      cases.map(async (item) =>
        this.toCase(
          item,
          rows.filter((row) => row.caseId === item.id),
          names,
          await this.reach(db.read, item.id),
        ),
      ),
    );
  }

  /** Sends one update or thank-you video to everyone who gave to a funded or closed case. */
  async send(caseId: string, input: ContributorMessageInput, context: CallContext): Promise<ContributorCase> {
    const actor = requirePermission(context.actor, 'donors:message');
    const { db, clock, ids } = this.deps;
    const now = clock.now();
    return db.transaction(async (tx) => {
      const item = await tx.cases.byId(caseId, 'update');
      if (!item) throw new DomainError('NOT_FOUND', 'Case not found');
      if (!finished(item.status)) throw new DomainError('VALIDATION_FAILED', `Only funded or closed cases message their donors (this one is ${item.status})`);
      const reach = await this.reach(tx, caseId);
      if (reach.contributors === 0) throw new DomainError('VALIDATION_FAILED', 'Nobody has given to this case yet');
      const row: ContributorMessageRow = {
        id: ids(),
        caseId,
        kind: input.kind,
        body: input.body.trim(),
        videoUrl: input.videoUrl ?? null,
        recipients: reach.contributors,
        sentBy: actor.id,
        sentAt: now,
      };
      await tx.cases.insertContributorMessage(row);
      await tx.audit.record({
        actorId: actor.id,
        actorRole: primaryRole(actor),
        action: 'case.contributors_messaged',
        entityType: 'case',
        entityId: caseId,
        before: null,
        after: { kind: row.kind, recipients: row.recipients, video: row.videoUrl !== null },
        ip: context.ip ?? null,
        requestId: context.requestId ?? null,
      });
      await tx.outbox.enqueue({ type: 'case.contributors_messaged', aggregateId: caseId, payload: { caseId, messageId: row.id } });
      const rows = await tx.cases.contributorMessages([caseId]);
      return this.toCase(item, rows, await this.names(tx, rows), reach);
    });
  }

  /** How many people gave (each once) and how many of them can be reached on WhatsApp. */
  private async reach(tx: Tx, caseId: string): Promise<{ contributors: number; onWhatsapp: number }> {
    const contacts = await tx.donations.contactsForCase(caseId);
    let onWhatsapp = 0;
    for (const contact of contacts) {
      const phone = contact.guestContact?.phone ?? (contact.donorId ? (await tx.users.byId(contact.donorId))?.phone : null);
      if (phone) onWhatsapp += 1;
    }
    return { contributors: contacts.length, onWhatsapp };
  }

  private async names(tx: Tx, rows: readonly ContributorMessageRow[]): Promise<Map<string, string>> {
    const ids = [...new Set(rows.map((row) => row.sentBy))];
    const users = await Promise.all(ids.map((id) => tx.users.byId(id)));
    return new Map(ids.map((id, index) => [id, users[index]?.displayName ?? '—']));
  }

  private toMessage(row: ContributorMessageRow, names: Map<string, string>): ContributorMessage {
    return {
      id: row.id,
      caseId: row.caseId,
      kind: row.kind,
      body: row.body,
      videoUrl: row.videoUrl,
      recipients: row.recipients,
      sentBy: { id: row.sentBy, name: names.get(row.sentBy) ?? '—' },
      sentAt: row.sentAt.toISOString(),
    };
  }

  private toCase(
    item: CaseRow,
    rows: readonly ContributorMessageRow[],
    names: Map<string, string>,
    reach: { contributors: number; onWhatsapp: number },
  ): ContributorCase {
    return {
      caseId: item.id,
      reference: item.reference,
      slug: item.slug,
      title: item.title,
      category: item.category,
      status: item.status as ContributorCase['status'],
      fundedAt: item.fundedAt?.toISOString() ?? null,
      closedAt: item.closedAt?.toISOString() ?? null,
      contributors: reach.contributors,
      onWhatsapp: reach.onWhatsapp,
      messages: rows.map((row) => this.toMessage(row, names)),
    };
  }
}
