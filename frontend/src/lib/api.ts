export type DurationType = '30m' | '1h' | '3d' | '5d';

export interface ProjectItem {
  _id: string;
  title: string;
  area: string;
  duration: DurationType;
  status: 'available' | 'active' | 'finished';
  startedAt: string | null;
  endsAt: string | null;
  finishedAt: string | null;
  outcomeNote: string;
  docDone: boolean;
  linkedinDone: boolean;
  instagramDone: boolean;
  xpEarned: number;
}

export interface UserStats {
  xp: number;
  level: number;
  streak: number;
  completedCount: number;
  rerollsRemainingToday: number;
  challengeDay: number;
  challengeTotalDays: number;
  availableCount: number;
}

export interface RollResponse {
  selected: ProjectItem;
  reelItems: Pick<ProjectItem, '_id' | 'title' | 'area' | 'duration'>[];
  stats: UserStats;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Erro HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getStats: () => request<UserStats>('/projects/stats'),
  getActive: () => request<ProjectItem[]>('/projects/active'),
  getHistory: () => request<ProjectItem[]>('/projects/history'),
  roll: (duration?: string, reroll = false) => {
    const params = new URLSearchParams();
    if (duration && duration !== 'any') params.set('duration', duration);
    if (reroll) params.set('reroll', 'true');
    return request<RollResponse>(`/projects/roll?${params.toString()}`);
  },
  accept: (id: string) => request<ProjectItem>(`/projects/${id}/accept`, { method: 'POST' }),
  updateNote: (id: string, outcomeNote: string) =>
    request<ProjectItem>(`/projects/${id}/note`, {
      method: 'PATCH',
      body: JSON.stringify({ outcomeNote }),
    }),
  finish: (
    id: string,
    payload: {
      outcomeNote?: string;
      docDone?: boolean;
      linkedinDone?: boolean;
      instagramDone?: boolean;
    },
  ) =>
    request<{ project: ProjectItem; drafts: { linkedin: string; instagram: string }; stats: UserStats }>(
      `/projects/${id}/finish`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
};

export const DURATION_LABELS: Record<DurationType, string> = {
  '30m': '30 min',
  '1h': '1 hora',
  '3d': '3 dias',
  '5d': '5 dias',
};

export function formatRemaining(endsAt: string | null, nowMs: number): { text: string; expired: boolean; pct: number } {
  if (!endsAt) return { text: '—', expired: false, pct: 0 };
  const end = new Date(endsAt).getTime();
  const diff = end - nowMs;
  if (diff <= 0) return { text: 'Tempo esgotado', expired: true, pct: 100 };

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return { text: `${days}d ${hours}h restantes`, expired: false, pct: 35 };
  if (hours > 0) return { text: `${hours}h ${mins}m restantes`, expired: false, pct: 45 };
  return { text: `${mins}m ${String(secs).padStart(2, '0')}s restantes`, expired: false, pct: 60 };
}

export function buildSocialDrafts(project: ProjectItem, note: string, day: number, totalDays: number) {
  const dur = DURATION_LABELS[project.duration];
  const cleanNote =
    note.trim() || 'Avancei na estrutura principal e validei a ideia dentro do tempo limite.';

  const linkedin = [
    `Dia ${day}/${totalDays} do meu desafio de projetos aleatórios.`,
    '',
    `Hoje a roleta sorteou: ${project.title} (${project.area} · tempo limite: ${dur}).`,
    '',
    `Até onde cheguei: ${cleanNote}`,
    '',
    `O objetivo não é perfeição — é praticar execução sob tempo limitado em áreas diferentes.`,
    '',
    `Documentação e código no GitHub: [link-do-repo]`,
  ].join('\n');

  const instagram = [
    `Dia ${day}/${totalDays} — ${dur} pra tentar tirar "${project.title}" do zero.`,
    '',
    `Até onde deu pra chegar: ${cleanNote}`,
    '',
    `Dica: posta um print ou vídeo curto de 10s nos Stories se estiver confortável hoje.`,
  ].join('\n');

  return { linkedin, instagram };
}
