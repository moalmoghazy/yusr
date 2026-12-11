import type { CaseCategory, Localized } from './types';
import { FOLLOWUP_STATUSES } from './followups';

/**
 * «رسائل المساهمين»: once a case is funded or closed, the team can send everyone who gave to it the latest
 * update, or a thank-you video, on WhatsApp (email for donors who left no number). Each donor also finds it
 * in the app under «آخر تحديثات تبرعاتك». The log is append-only (0018_contributor_messages.sql) and no
 * message names a donor or shows their contact details in the hub.
 */
export const CONTRIBUTOR_MESSAGE_KINDS = ['update', 'thanks_video'] as const;
export type ContributorMessageKind = (typeof CONTRIBUTOR_MESSAGE_KINDS)[number];

/** Cases whose contributors can be messaged: the same as the follow-up board. */
export const CONTRIBUTOR_MESSAGE_STATUSES = FOLLOWUP_STATUSES;

export const CONTRIBUTOR_MESSAGE_MAX_LENGTH = 600;

export interface ContributorMessage {
  id: string;
  caseId: string;
  kind: ContributorMessageKind;
  body: string;
  /** An https MP4 link (thank-you videos). */
  videoUrl: string | null;
  /** How many donors it went to (each donor once, however many gifts). */
  recipients: number;
  sentBy: { id: string; name: string };
  sentAt: string;
}

/** A funded or closed case with how many people gave to it and what they were sent, newest first. */
export interface ContributorCase {
  caseId: string;
  reference: string;
  slug: string;
  title: Localized;
  category: CaseCategory;
  status: (typeof CONTRIBUTOR_MESSAGE_STATUSES)[number];
  fundedAt: string | null;
  closedAt: string | null;
  /** Donors (each once). */
  contributors: number;
  /** Of them, how many left a WhatsApp number (the rest are reached by email or in the app). */
  onWhatsapp: number;
  messages: ContributorMessage[];
}
