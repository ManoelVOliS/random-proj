import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DurationType = '30m' | '1h' | '3d' | '5d';
export type ProjectStatus = 'available' | 'active' | 'finished';

@Schema({ timestamps: true })
export class Project extends Document {
  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  area: string;

  @Prop({ required: true, enum: ['30m', '1h', '3d', '5d'] })
  duration: DurationType;

  @Prop({ required: true, enum: ['available', 'active', 'finished'], default: 'available' })
  status: ProjectStatus;

  @Prop({ type: Date, default: null })
  startedAt: Date | null;

  @Prop({ type: Date, default: null })
  endsAt: Date | null;

  @Prop({ type: Date, default: null })
  finishedAt: Date | null;

  @Prop({ default: '' })
  outcomeNote: string;

  @Prop({ default: false })
  docDone: boolean;

  @Prop({ default: false })
  linkedinDone: boolean;

  @Prop({ default: false })
  instagramDone: boolean;

  @Prop({ default: 0 })
  xpEarned: number;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);

@Schema({ timestamps: true })
export class UserStats extends Document {
  @Prop({ default: 'default', unique: true })
  key: string;

  @Prop({ default: 0 })
  xp: number;

  @Prop({ default: 0 })
  streak: number;

  @Prop({ default: 0 })
  completedCount: number;

  @Prop({ type: String, default: null })
  lastCompletedDate: string | null;

  @Prop({ default: 1 })
  rerollsRemainingToday: number;

  @Prop({ type: String, default: null })
  lastRerollDate: string | null;
}

export const UserStatsSchema = SchemaFactory.createForClass(UserStats);
