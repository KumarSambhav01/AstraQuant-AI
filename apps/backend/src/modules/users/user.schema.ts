import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** pending = not offered yet / not finished; completed or skipped = don't offer again. */
export const TOUR_STATUSES = ['pending', 'completed', 'skipped'] as const;

export type TourStatus = (typeof TOUR_STATUSES)[number];

/** The voice assistant's default name. */
/** A "What's new" release key, e.g. 2026-12. */
export const WHATS_NEW_KEY_PATTERN = /^[A-Za-z0-9._-]{1,20}$/;

export const DEFAULT_ASSISTANT_NAME = 'Astra';

/** 2–20 letters in any script (combining marks allowed for Devanagari etc.), no spaces, digits or symbols. */
export const ASSISTANT_NAME_PATTERN = /^[\p{L}\p{M}]{2,20}$/u;

export type UserDocument = HydratedDocument<User>;

@Schema({
  collection: 'users',
  timestamps: true,
})
export class User {
  @Prop({
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  })
  name!: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email!: string;

  @Prop({
    required: true,
    select: false,
  })
  passwordHash!: string;

  /** Access tokens issued before this moment are rejected. */
  @Prop({
    type: Date,
    default: null,
  })
  passwordChangedAt!: Date | null;

  /** ISO 4217 code amounts are shown in; amounts are stored in their own currency. */
  @Prop({
    default: 'USD',
    uppercase: true,
    trim: true,
    match: /^[A-Z]{3}$/,
  })
  displayCurrency!: string;

  /** Guided tour: offered on first login while `pending`. */
  @Prop({
    type: String,
    enum: TOUR_STATUSES,
    default: 'pending',
  })
  tourStatus!: TourStatus;

  /** The dashboard "Get started" checklist was hidden. */
  @Prop({
    default: false,
  })
  checklistHidden!: boolean;

  /** What the user calls the voice assistant. Plain data, never an instruction. */
  @Prop({
    default: DEFAULT_ASSISTANT_NAME,
    trim: true,
    match: ASSISTANT_NAME_PATTERN,
  })
  assistantName!: string;

  /** Voice help mode: spoken page summaries, labels read on focus, larger controls. */
  @Prop({
    default: false,
  })
  voiceHelp!: boolean;

  /** The first-login voice welcome was shown (finished or skipped); never shown twice. */
  @Prop({
    default: false,
  })
  voiceWelcomeSeen!: boolean;

  /** Release key of the last "What's new" card the user closed ('' = none yet). */
  @Prop({
    default: '',
    maxlength: 20,
  })
  whatsNewSeen!: string;

  @Prop({
    default: true,
  })
  isActive!: boolean;

  @Prop({
    default: false,
  })
  emailVerified!: boolean;

  createdAt!: Date;

  updatedAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);