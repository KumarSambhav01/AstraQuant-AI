import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { User, UserDocument, type TourStatus } from './user.schema';

/** Profile fields the user may change themselves. */
export interface ProfileChanges {
  name?: string;
  displayCurrency?: string;
  tourStatus?: TourStatus;
  checklistHidden?: boolean;
  assistantName?: string;
  voiceHelp?: boolean;
  voiceWelcomeSeen?: boolean;
  whatsNewSeen?: string;
}

interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
}

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async create(input: CreateUserInput): Promise<UserDocument> {
    const user = new this.userModel(input);

    return user.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({
        email: email.toLowerCase().trim(),
      })
      .select('+passwordHash')
      .exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async findByIdWithPassword(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).select('+passwordHash').exec();
  }

  async updateName(id: string, name: string): Promise<UserDocument | null> {
    return this.updateProfile(id, { name });
  }

  async updateProfile(
    id: string,
    changes: ProfileChanges,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(
        id,
        { $set: changes },
        { new: true, runValidators: true },
      )
      .exec();
  }

  async updatePassword(
    id: string,
    passwordHash: string,
    changedAt: Date,
  ): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: id },
        { $set: { passwordHash, passwordChangedAt: changedAt } },
      )
      .exec();
  }

  async markEmailVerified(id: string): Promise<void> {
    await this.userModel
      .updateOne({ _id: id }, { $set: { emailVerified: true } })
      .exec();
  }

  async existsByEmail(email: string): Promise<boolean> {
    const user = await this.userModel
      .exists({
        email: email.toLowerCase().trim(),
      })
      .exec();

    return user !== null;
  }
}