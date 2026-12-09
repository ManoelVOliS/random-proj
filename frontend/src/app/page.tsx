'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  api,
  buildSocialDrafts,
  DURATION_LABELS,
  DurationType,
  formatRemaining,
  ProjectItem,
  UserStats,
} from '@/lib/api';

type Tab = 'hoje' | 'ativos' | 'historico';

const TIMEBOX_OPTIONS: { value: string; label: string }[] = [
  { value: 'any', label: 'Qualquer tempo' },
  { value: '30m', label: '30 min' },
  { value: '1h', label: '1 hora' },
  { value: '3d', label: '3 dias' },
  { value: '5d', label: '5 dias' },
];

export default function HomePage() {
  const [tab, setTab] = useState<Tab>('hoje');
  const [stats, setStats] = useState<UserStats | null>(null);
  const [activeProjects, setActiveProjects] = useState<ProjectItem[]>([]);
  const [history, setHistory] = useState<ProjectItem[]>([]);
  const [durationFilter, setDurationFilter] = useState<string>('any');

  // Vertical Reel state
  const [reelWindow, setReelWindow] = useState<Pick<ProjectItem, '_id' | 'title' | 'area' | 'duration'>[]>([]);
  const [drawn, setDrawn] = useState<ProjectItem | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live clock for countdown timers
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Closing / Time-Up & Social Post screen state
  const [closingProject, setClosingProject] = useState<ProjectItem | null>(null);
  const [closingNote, setClosingNote] = useState('');
  const [docDone, setDocDone] = useState(false);
  const [linkedinDone, setLinkedinDone] = useState(false);
  const [instagramDone, setInstagramDone] = useState(false);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [s, a, h] = await Promise.all([api.getStats(), api.getActive(), api.getHistory()]);
      setStats(s);
      setActiveProjects(a);
      setHistory(h);
    } catch {
      setErrorMsg('Não foi possível conectar à API. Verifique se o backend está rodando.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleRoll = async (isReroll = false) => {
    setErrorMsg(null);
    setSpinning(true);
    try {
      const res = await api.roll(durationFilter, isReroll);
      setStats(res.stats);

      const pool = [...res.reelItems, res.selected];
      let step = 0;
      const totalSteps = 14;

      const interval = setInterval(() => {
        step += 1;
        if (step < totalSteps) {
          const slice = Array.from({ length: 5 }, (_, idx) => pool[(step + idx) % pool.length]);
          setReelWindow(slice);
        } else {
          clearInterval(interval);
          const f = res.reelItems;
          setReelWindow([
            f[0] || res.selected,
            f[1] || res.selected,
            res.selected,
            f[2] || res.selected,
            f[3] || res.selected,
          ]);
          setDrawn(res.selected);
          setSpinning(false);
        }
      }, 75);
    } catch (e: any) {
      setSpinning(false);
      setErrorMsg(e.message || 'Erro ao sortear projeto.');
    }
  };

  const handleAccept = async () => {
    if (!drawn) return;
    setErrorMsg(null);
    try {
      await api.accept(drawn._id);
      setDrawn(null);
      setReelWindow([]);
      await loadAll();
      setTab('ativos');
    } catch (e: any) {
      setErrorMsg(e.message || 'Erro ao aceitar projeto.');
    }
  };

  const openClosingScreen = (project: ProjectItem) => {
    setClosingProject(project);
    setClosingNote(project.outcomeNote || '');
    setDocDone(project.docDone || false);
    setLinkedinDone(project.linkedinDone || false);
    setInstagramDone(project.instagramDone || false);
    setCopiedPlatform(null);
  };

  const handleSaveFinish = async () => {
    if (!closingProject) return;
    try {
      await api.finish(closingProject._id, {
        outcomeNote: closingNote,
        docDone,
        linkedinDone,
        instagramDone,
      });
      setClosingProject(null);
      await loadAll();
      setTab('historico');
    } catch (e: any) {
      setErrorMsg(e.message || 'Erro ao encerrar projeto.');
    }
  };

  const handleCopy = async (platform: 'linkedin' | 'instagram', text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedPlatform(platform);
    setTimeout(() => setCopiedPlatform(null), 2000);
  };

  // ==========================================
  // VIEW 04: TEMPO ESGOTADO & POST (ENCERRAMENTO)
  // ==========================================
  if (closingProject) {
    const day = stats?.challengeDay ?? 1;
    const totalDays = stats?.challengeTotalDays ?? 55;
    const drafts = buildSocialDrafts(closingProject, closingNote, day, totalDays);
    const bonusXp = (docDone ? 30 : 0) + (linkedinDone ? 40 : 0) + (instagramDone ? 20 : 0);

    return (
      <div className="min-h-screen bg-[#0E0E0D] text-[#F2F0EA]">
        <header className="border-b border-[#2A2A26] px-6 md:px-16 py-5 flex items-center justify-between">
          <button
            onClick={() => setClosingProject(null)}
            className="text-base font-bold tracking-tight hover:opacity-80 cursor-pointer"
          >
            random-proj
          </button>
          <span className="text-sm text-[#A09E96]">Encerramento do projeto</span>
          <div className="px-3 py-1.5 rounded-lg bg-[#161614] border border-[#E85D35] text-xs font-semibold flex items-center gap-2">
            <span className="text-[#E85D35]">+{100 + bonusXp} XP</span>
            <span className="text-[#6B6963]">·</span>
            <span>Sequência {(stats?.streak ?? 0) + 1}d</span>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
          {/* Banner */}
          <div className="p-6 rounded-2xl bg-[#161614] border border-[#E85D35] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#E85D35]">
                Tempo encerrado — {DURATION_LABELS[closingProject.duration]}
              </p>
              <h1 className="text-xl font-bold">{closingProject.title}</h1>
              <p className="text-xs text-[#A09E96]">
                {closingProject.area} · Dia {day}/{totalDays} do desafio
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setClosingProject(null)}
                className="px-4 py-2.5 rounded-lg bg-[#20201D] border border-[#2A2A26] text-xs font-medium text-[#A09E96] hover:text-[#F2F0EA] cursor-pointer"
              >
                Voltar
              </button>
              <button
                onClick={handleSaveFinish}
                className="px-5 py-2.5 rounded-lg bg-[#F2F0EA] text-[#161614] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                Salvar no Histórico
              </button>
            </div>
          </div>

          {/* Checklist + Outcome Note */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5 p-5 rounded-2xl bg-[#161614] border border-[#2A2A26] space-y-3">
              <h2 className="text-sm font-semibold">Lembretes de encerramento</h2>
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={docDone}
                    onChange={(e) => setDocDone(e.target.checked)}
                    className="accent-[#E85D35] w-4 h-4"
                  />
                  <span className={docDone ? 'text-[#F2F0EA]' : 'text-[#A09E96]'}>
                    Criar documentação (README + print)
                  </span>
                </span>
                <span className="text-xs text-[#6B6963] font-semibold">+30 XP</span>
              </label>

              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={linkedinDone}
                    onChange={(e) => setLinkedinDone(e.target.checked)}
                    className="accent-[#E85D35] w-4 h-4"
                  />
                  <span className={linkedinDone ? 'text-[#F2F0EA]' : 'text-[#A09E96]'}>
                    Publicar resumo no LinkedIn
                  </span>
                </span>
                <span className="text-xs text-[#6B6963] font-semibold">+40 XP</span>
              </label>

              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={instagramDone}
                    onChange={(e) => setInstagramDone(e.target.checked)}
                    className="accent-[#E85D35] w-4 h-4"
                  />
                  <span className={instagramDone ? 'text-[#F2F0EA]' : 'text-[#A09E96]'}>
                    Postar no Instagram (opcional — se estiver confortável)
                  </span>
                </span>
                <span className="text-xs text-[#6B6963] font-semibold">+20 XP</span>
              </label>
            </div>

            <div className="md:col-span-7 p-5 rounded-2xl bg-[#161614] border border-[#2A2A26] space-y-2.5">
              <h2 className="text-sm font-semibold">Até onde eu cheguei</h2>
              <textarea
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                rows={4}
                placeholder="Descreva rapidamente o que conseguiu construir no tempo limite..."
                className="w-full rounded-xl bg-[#0E0E0D] border border-[#2A2A26] p-3 text-sm text-[#F2F0EA] placeholder:text-[#6B6963] focus:outline-none focus:border-[#E85D35]"
              />
            </div>
          </div>

          {/* Ready-to-copy Social Drafts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl bg-[#161614] border border-[#2A2A26] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">Descrição pronta · LinkedIn</h3>
                  <span className="text-xs text-[#6B6963]">Build in public</span>
                </div>
                <button
                  onClick={() => handleCopy('linkedin', drafts.linkedin)}
                  className="px-3 py-1.5 rounded-lg bg-[#20201D] border border-[#2A2A26] text-xs font-semibold hover:border-[#E85D35] cursor-pointer"
                >
                  {copiedPlatform === 'linkedin' ? 'Copiado' : 'Copiar texto'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#A09E96] p-4 rounded-xl bg-[#0E0E0D] border border-[#2A2A26]">
                {drafts.linkedin}
              </pre>
            </div>

            <div className="p-5 rounded-2xl bg-[#161614] border border-[#2A2A26] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">Descrição pronta · Instagram</h3>
                  <span className="text-xs text-[#6B6963]">Opcional</span>
                </div>
                <button
                  onClick={() => handleCopy('instagram', drafts.instagram)}
                  className="px-3 py-1.5 rounded-lg bg-[#20201D] border border-[#2A2A26] text-xs font-semibold hover:border-[#E85D35] cursor-pointer"
                >
                  {copiedPlatform === 'instagram' ? 'Copiado' : 'Copiar texto'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#A09E96] p-4 rounded-xl bg-[#0E0E0D] border border-[#2A2A26]">
                {drafts.instagram}
              </pre>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E0E0D] text-[#F2F0EA]">
      {/* Quiet Top Navigation Bar */}
      <header className="border-b border-[#2A2A26] px-6 md:px-16 py-5 flex flex-wrap items-center justify-between gap-4">
        <span className="text-base font-bold tracking-tight">random-proj</span>

        <nav className="flex items-center gap-7 text-sm">
          {[
            { id: 'hoje' as Tab, label: 'Hoje' },
            { id: 'ativos' as Tab, label: `Em andamento (${activeProjects.length})` },
            { id: 'historico' as Tab, label: 'Histórico' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`relative pb-1 cursor-pointer transition-colors ${
                  active ? 'text-[#F2F0EA] font-semibold' : 'text-[#A09E96] hover:text-[#F2F0EA]'
                }`}
              >
                {item.label}
                {active && <span className="absolute left-0 right-0 -bottom-1 h-0.5 bg-[#E85D35]" />}
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-1.5 rounded-lg bg-[#161614] border border-[#2A2A26] text-xs flex items-center gap-2.5">
          <span className="font-semibold text-[#F2F0EA]">
            Dia {stats?.challengeDay ?? 1}/{stats?.challengeTotalDays ?? 55}
          </span>
          <span className="text-[#6B6963]">·</span>
          <span className="font-semibold text-[#E85D35]">Sequência {stats?.streak ?? 0}d</span>
          <span className="text-[#6B6963]">·</span>
          <span className="text-[#A09E96]">
            Nível {stats?.level ?? 1} · {stats?.xp ?? 0} XP
          </span>
        </div>
      </header>

      {errorMsg && (
        <div className="max-w-4xl mx-auto mt-4 px-6">
          <div className="p-3 rounded-xl bg-[#161614] border border-[#E85D35] text-xs text-[#E85D35]">
            {errorMsg}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 01: HOJE — VERTICAL REEL               */}
      {/* ========================================== */}
      {tab === 'hoje' && (
        <main className="max-w-4xl mx-auto px-6 py-10 flex flex-col items-center gap-7">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Um projeto aleatório por dia.</h1>
            <p className="text-sm text-[#A09E96]">
              Sem dificuldade definida — o objetivo é ver até onde você chega dentro do tempo.
            </p>
          </div>

          {/* Timebox Segmented Filter */}
          <div className="p-1 rounded-xl bg-[#20201D] flex flex-wrap items-center gap-1">
            {TIMEBOX_OPTIONS.map((opt) => {
              const active = durationFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setDurationFilter(opt.value)}
                  className={`px-3.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#161614] border border-[#2A2A26] text-[#F2F0EA] font-semibold'
                      : 'text-[#A09E96] hover:text-[#F2F0EA]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Vertical Name Reel */}
          <div className="w-full rounded-2xl bg-[#161614] border border-[#2A2A26] p-6 space-y-2.5 min-h-[320px] flex flex-col justify-center">
            {reelWindow.length === 0 ? (
              <div className="text-center py-14 space-y-2">
                <p className="text-base font-medium text-[#A09E96]">
                  Pronto para sortear o projeto de hoje
                </p>
                <p className="text-xs text-[#6B6963]">
                  {stats?.availableCount ?? 80} projetos inéditos disponíveis no pool
                </p>
              </div>
            ) : (
              reelWindow.map((item, idx) => {
                const isCenter = idx === 2;
                const opacity = idx === 0 || idx === 4 ? 'opacity-20' : idx === 1 || idx === 3 ? 'opacity-45' : 'opacity-100';

                if (isCenter) {
                  return (
                    <div
                      key={`${item._id}-${idx}`}
                      className="px-5 py-4 rounded-xl bg-[#0E0E0D] border-2 border-[#E85D35] flex items-center justify-between gap-4 transition-all"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E85D35] shrink-0" />
                        <span className="text-base font-semibold text-[#F2F0EA]">{item.title}</span>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#161614] border border-[#2A2A26] text-xs font-semibold text-[#E85D35] shrink-0">
                        {item.area} · {DURATION_LABELS[item.duration]}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={`${item._id}-${idx}`}
                    className={`px-6 py-2.5 flex items-center justify-between gap-4 ${opacity} transition-opacity`}
                  >
                    <span className="text-sm text-[#F2F0EA] truncate">{item.title}</span>
                    <span className="text-xs text-[#A09E96] shrink-0">
                      {item.area} · {DURATION_LABELS[item.duration]}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Reel Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!drawn ? (
              <button
                onClick={() => handleRoll(false)}
                disabled={spinning}
                className="px-6 py-3 rounded-xl bg-[#F2F0EA] text-[#161614] text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {spinning ? 'Sorteando...' : 'Sortear projeto'}
              </button>
            ) : (
              <>
                <button
                  onClick={() => handleRoll(true)}
                  disabled={spinning || (stats?.rerollsRemainingToday ?? 0) <= 0}
                  className="px-5 py-3 rounded-xl bg-[#F2F0EA] text-[#161614] text-sm font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  Girar novamente
                </button>
                <button
                  onClick={handleAccept}
                  disabled={spinning}
                  className="px-6 py-3 rounded-xl bg-[#E85D35] text-[#F2F0EA] text-sm font-semibold hover:opacity-90 cursor-pointer"
                >
                  Aceitar este projeto
                </button>
                <span className="text-xs text-[#6B6963]">
                  {stats?.rerollsRemainingToday ?? 0} giro extra restante hoje
                </span>
              </>
            )}
          </div>

          {/* Bottom Strip: Active Simultaneous Projects */}
          {activeProjects.length > 0 && (
            <section className="w-full pt-4 space-y-3">
              <h2 className="text-xs font-semibold text-[#A09E96]">Em andamento agora</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProjects.slice(0, 2).map((p) => {
                  const rem = formatRemaining(p.endsAt, nowMs);
                  return (
                    <div
                      key={p._id}
                      onClick={() => (rem.expired ? openClosingScreen(p) : setTab('ativos'))}
                      className="p-4 rounded-xl bg-[#161614] border border-[#2A2A26] hover:border-[#E85D35] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{p.title}</p>
                        <p className="text-xs text-[#A09E96]">
                          {p.area} · {DURATION_LABELS[p.duration]}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#E85D35] shrink-0">
                        {rem.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      )}

      {/* ========================================== */}
      {/* TAB 02: EM ANDAMENTO                       */}
      {/* ========================================== */}
      {tab === 'ativos' && (
        <main className="max-w-4xl mx-auto px-6 py-10 space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Projetos em andamento</h1>
            <p className="text-sm text-[#A09E96]">
              Gerencie seu tempo entre o projeto do dia e os projetos de vários dias.
            </p>
          </div>

          {activeProjects.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#161614] border border-[#2A2A26] text-center space-y-3">
              <p className="text-sm text-[#A09E96]">Nenhum projeto ativo no momento.</p>
              <button
                onClick={() => setTab('hoje')}
                className="px-4 py-2 rounded-lg bg-[#E85D35] text-xs font-semibold cursor-pointer"
              >
                Ir para a roleta
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeProjects.map((p) => {
                const rem = formatRemaining(p.endsAt, nowMs);
                return (
                  <div
                    key={p._id}
                    className={`p-6 rounded-2xl bg-[#161614] border space-y-4 ${
                      rem.expired ? 'border-[#E85D35]' : 'border-[#2A2A26]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5">
                        <span className="px-2.5 py-1 rounded-md bg-[#20201D] text-xs font-semibold">
                          {DURATION_LABELS[p.duration]}
                        </span>
                        <span className="text-xs text-[#A09E96]">{p.area}</span>
                      </div>
                      <span className="text-xs font-semibold text-[#E85D35]">{rem.text}</span>
                    </div>

                    <h2 className="text-base font-semibold">{p.title}</h2>

                    <div className="w-full h-1.5 rounded-full bg-[#20201D] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${rem.expired ? 'bg-[#E85D35]' : 'bg-[#F2F0EA]'}`}
                        style={{ width: `${rem.pct}%` }}
                      />
                    </div>

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                      <input
                        type="text"
                        defaultValue={p.outcomeNote}
                        onBlur={(e) => api.updateNote(p._id, e.target.value)}
                        placeholder="Anotar até onde cheguei..."
                        className="flex-1 bg-[#0E0E0D] border border-[#2A2A26] rounded-lg px-3 py-2 text-xs text-[#F2F0EA] placeholder:text-[#6B6963] focus:outline-none focus:border-[#E85D35]"
                      />
                      <button
                        onClick={() => openClosingScreen(p)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                          rem.expired
                            ? 'bg-[#E85D35] text-[#F2F0EA]'
                            : 'bg-[#0E0E0D] border border-[#2A2A26] text-[#F2F0EA] hover:border-[#E85D35]'
                        }`}
                      >
                        {rem.expired ? 'Tempo esgotado · Encerrar & Postar' : 'Encerrar no estado atual'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* ========================================== */}
      {/* TAB 03: HISTÓRICO                          */}
      {/* ========================================== */}
      {tab === 'historico' && (
        <main className="max-w-4xl mx-auto px-6 py-10 space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Histórico</h1>
            <p className="text-sm text-[#A09E96]">
              {history.length} projetos encerrados · Sequência atual de {stats?.streak ?? 0} dias
            </p>
          </div>

          <div className="rounded-2xl bg-[#161614] border border-[#2A2A26] divide-y divide-[#2A2A26]">
            {history.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#6B6963]">
                Nenhum projeto encerrado ainda.
              </p>
            ) : (
              history.map((item) => (
                <div key={item._id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <div className="flex items-center gap-3 text-xs text-[#A09E96]">
                      <span>
                        {item.area} · {DURATION_LABELS[item.duration]}
                      </span>
                      <span className="text-[#E85D35] font-semibold">+{item.xpEarned} XP</span>
                      <span className="text-[#6B6963]">
                        {item.finishedAt
                          ? new Date(item.finishedAt).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: 'short',
                            })
                          : ''}
                      </span>
                    </div>
                  </div>
                  {item.outcomeNote && (
                    <p className="text-xs text-[#A09E96]">{item.outcomeNote}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </main>
      )}
    </div>
  );
}
