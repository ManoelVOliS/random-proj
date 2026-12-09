import { Injectable, OnModuleInit, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DurationType, Project, UserStats } from './project.schema';
import { SEED_PROJECTS } from './projects.seed';

const DURATION_MS: Record<DurationType, number> = {
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '5d': 5 * 24 * 60 * 60 * 1000,
};

const DURATION_LABEL: Record<DurationType, string> = {
  '30m': '30 min',
  '1h': '1 hora',
  '3d': '3 dias',
  '5d': '5 dias',
};

const DURATION_XP: Record<DurationType, number> = {
  '30m': 60,
  '1h': 100,
  '3d': 220,
  '5d': 350,
};

const CHALLENGE_START = new Date('2026-12-08T00:00:00-03:00');
const CHALLENGE_TOTAL_DAYS = 55;

@Injectable()
export class ProjectsService implements OnModuleInit {
  constructor(
    @InjectModel(Project.name) private projectModel: Model<Project>,
    @InjectModel(UserStats.name) private statsModel: Model<UserStats>,
  ) {}

  async onModuleInit() {
    const count = await this.projectModel.countDocuments();
    if (count === 0) {
      await this.projectModel.insertMany(
        SEED_PROJECTS.map((p) => ({ ...p, status: 'available' })),
      );
      console.log(`Seeded ${SEED_PROJECTS.length} random projects.`);
    }
    await this.getOrCreateStats();
  }

  private todayKey(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private getChallengeDay(): number {
    const diff = Date.now() - CHALLENGE_START.getTime();
    const day = Math.floor(diff / (24 * 60 * 60 * 1000)) + 1;
    return Math.max(1, Math.min(CHALLENGE_TOTAL_DAYS, day));
  }

  async getOrCreateStats() {
    let stats = await this.statsModel.findOne({ key: 'default' });
    if (!stats) {
      stats = await this.statsModel.create({ key: 'default', rerollsRemainingToday: 1 });
    }
    const today = this.todayKey();
    if (stats.lastRerollDate !== today) {
      stats.rerollsRemainingToday = 1;
      stats.lastRerollDate = today;
      await stats.save();
    }
    const level = Math.floor(stats.xp / 200) + 1;
    const challengeDay = this.getChallengeDay();
    const availableCount = await this.projectModel.countDocuments({ status: 'available' });

    return {
      xp: stats.xp,
      level,
      streak: stats.streak,
      completedCount: stats.completedCount,
      rerollsRemainingToday: stats.rerollsRemainingToday,
      challengeDay,
      challengeTotalDays: CHALLENGE_TOTAL_DAYS,
      availableCount,
    };
  }

  async roll(duration?: string, isReroll = false) {
    const statsDoc = await this.statsModel.findOne({ key: 'default' });
    if (isReroll && statsDoc) {
      if (statsDoc.rerollsRemainingToday <= 0) {
        throw new BadRequestException('Sem giros extras restantes hoje.');
      }
      statsDoc.rerollsRemainingToday -= 1;
      statsDoc.lastRerollDate = this.todayKey();
      await statsDoc.save();
    }

    const match: Record<string, any> = { status: 'available' };
    if (duration && ['30m', '1h', '3d', '5d'].includes(duration)) {
      match.duration = duration;
    }

    const sampled = await this.projectModel.aggregate([
      { $match: match },
      { $sample: { size: 1 } },
    ]);

    if (!sampled.length) {
      throw new NotFoundException('Nenhum projeto disponível para esse filtro.');
    }

    const selected = sampled[0];

    // Fetch 10 filler items for the vertical scrolling reel animation
    const fillers = await this.projectModel.aggregate([
      { $match: { _id: { $ne: selected._id } } },
      { $sample: { size: 10 } },
      { $project: { _id: 1, title: 1, area: 1, duration: 1 } },
    ]);

    return {
      selected,
      reelItems: fillers,
      stats: await this.getOrCreateStats(),
    };
  }

  async accept(id: string) {
    const project = await this.projectModel.findById(id);
    if (!project) throw new NotFoundException('Projeto não encontrado.');
    if (project.status !== 'available') {
      throw new BadRequestException('Projeto já foi iniciado ou encerrado.');
    }

    const now = new Date();
    project.status = 'active';
    project.startedAt = now;
    project.endsAt = new Date(now.getTime() + DURATION_MS[project.duration]);
    await project.save();
    return project;
  }

  async getActive() {
    return this.projectModel
      .find({ status: 'active' })
      .sort({ endsAt: 1 })
      .exec();
  }

  async updateNote(id: string, outcomeNote: string) {
    const project = await this.projectModel.findById(id);
    if (!project) throw new NotFoundException('Projeto não encontrado.');
    project.outcomeNote = outcomeNote;
    await project.save();
    return project;
  }

  async finish(
    id: string,
    payload: {
      outcomeNote?: string;
      docDone?: boolean;
      linkedinDone?: boolean;
      instagramDone?: boolean;
    },
  ) {
    const project = await this.projectModel.findById(id);
    if (!project) throw new NotFoundException('Projeto não encontrado.');

    if (payload.outcomeNote !== undefined) project.outcomeNote = payload.outcomeNote;
    if (payload.docDone !== undefined) project.docDone = payload.docDone;
    if (payload.linkedinDone !== undefined) project.linkedinDone = payload.linkedinDone;
    if (payload.instagramDone !== undefined) project.instagramDone = payload.instagramDone;

    const wasAlreadyFinished = project.status === 'finished';
    project.status = 'finished';
    if (!project.finishedAt) project.finishedAt = new Date();

    const baseXp = DURATION_XP[project.duration];
    const bonusXp =
      (project.docDone ? 30 : 0) +
      (project.linkedinDone ? 40 : 0) +
      (project.instagramDone ? 20 : 0);
    const totalXp = baseXp + bonusXp;
    const xpDiff = totalXp - (project.xpEarned || 0);
    project.xpEarned = totalXp;
    await project.save();

    const stats = await this.statsModel.findOne({ key: 'default' });
    if (stats) {
      stats.xp += xpDiff;
      if (!wasAlreadyFinished) {
        stats.completedCount += 1;
        const today = this.todayKey();
        if (stats.lastCompletedDate !== today) {
          stats.streak += 1;
          stats.lastCompletedDate = today;
        }
      }
      await stats.save();
    }

    return {
      project,
      drafts: this.buildSocialDrafts(project),
      stats: await this.getOrCreateStats(),
    };
  }

  async getHistory() {
    return this.projectModel
      .find({ status: 'finished' })
      .sort({ finishedAt: -1 })
      .exec();
  }

  buildSocialDrafts(project: Project) {
    const day = this.getChallengeDay();
    const durLabel = DURATION_LABEL[project.duration];
    const note =
      project.outcomeNote?.trim() ||
      'Avancei na estrutura principal e validei a ideia dentro do tempo limite.';

    const linkedin = [
      `Dia ${day}/${CHALLENGE_TOTAL_DAYS} do meu desafio de projetos aleatórios.`,
      '',
      `Hoje a roleta sorteou: ${project.title} (${project.area} · tempo limite: ${durLabel}).`,
      '',
      `Até onde cheguei: ${note}`,
      '',
      `O objetivo não é perfeição — é praticar execução sob tempo limitado em áreas diferentes.`,
      '',
      `Documentação e código no GitHub: [link-do-repo]`,
    ].join('\n');

    const instagram = [
      `Dia ${day}/${CHALLENGE_TOTAL_DAYS} — ${durLabel} pra tentar tirar "${project.title}" do zero.`,
      '',
      `Até onde deu pra chegar: ${note}`,
      '',
      `Dica: posta um print ou vídeo curto de 10s nos Stories se estiver confortável hoje.`,
    ].join('\n');

    return { linkedin, instagram };
  }
}
