import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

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