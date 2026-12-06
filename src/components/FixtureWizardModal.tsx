import React, { useMemo, useState } from 'react';
import { Calendar, Loader2, Trophy, X } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  getUpcomingSundayISO,
  previewChampionshipStructure,
} from '../lib/ligaFullUtils';
import { FixtureConfig } from '../types/league';

interface FixtureWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  campeonatoId: string;
  campeonatoNome: string;
  clubCount: number;
  hasExistingMatches: boolean;
}

export const FixtureWizardModal: React.FC<FixtureWizardModalProps> = ({
  isOpen,
  onClose,
  campeonatoId,
  campeonatoNome,
  clubCount,
  hasExistingMatches,
}) => {
  const { generateChampionshipSchedule, showToast } = useLeague();

  const [config, setConfig] = useState<FixtureConfig>(() => ({
    format: 'ROUND_ROBIN',
    turns: 1,
    numGroups: 2,
    groupPlayType: 'WITHIN_GROUP',
    playoffs: true,
    playoffTeamsPerGroup: 4,
    startDate: getUpcomingSundayISO(),
  }));
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [generating, setGenerating] = useState(false);

  const preview = useMemo(
    () => previewChampionshipStructure(clubCount, config),
    [clubCount, config]
  );

  const formattedStartDate = useMemo(() => {
    const iso = config.startDate || getUpcomingSundayISO();
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return 'Domingo';
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }, [config.startDate]);

  const validGroupCounts = useMemo(() => {
    if (clubCount < 4) return [2];
    const options: number[] = [];
    for (let g = 2; g <= Math.floor(clubCount / 2); g += 1) {
      if (clubCount / g >= 2 && g % 2 === 0) {
        options.push(g);
      }
    }
    return options.length > 0 ? options : [2];
  }, [clubCount]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (hasExistingMatches && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setGenerating(true);
    try {
      await generateChampionshipSchedule(campeonatoId, config);
      setConfirmReplace(false);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar tabela de jogos.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Construtor de Tabela de Jogos"
    >
      <div className="w-full sm:max-w-3xl bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold text-white truncate">
              Construtor de Tabela
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {campeonatoNome} · Gere todas as rodadas automaticamente
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmReplace(false);
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left Column: Config */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="wizard-format"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                1. Formato da Fase Inicial
              </label>
              <select
                id="wizard-format"
                value={config.format}
                onChange={(e) => {
                  const nextFmt = e.target.value as 'ROUND_ROBIN' | 'GROUP_STAGE';
                  setConfig((prev) => ({
                    ...prev,
                    format: nextFmt,
                    playoffTeamsPerGroup:
                      nextFmt === 'GROUP_STAGE' && prev.playoffTeamsPerGroup === 4
                        ? 2
                        : prev.playoffTeamsPerGroup,
                  }));
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
              >
                <option value="ROUND_ROBIN">Pontos Corridos (Grupo Único)</option>
                <option value="GROUP_STAGE" disabled={clubCount < 4}>
                  Fase de Grupos {clubCount < 4 ? '(mín. 4 clubes)' : ''}
                </option>
              </select>
            </div>

            {config.format === 'GROUP_STAGE' && (
              <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-white/10 space-y-3">
                <div>
                  <label
                    htmlFor="wizard-groups"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Número de Grupos
                  </label>
                  <select
                    id="wizard-groups"
                    value={config.numGroups}
                    onChange={(e) => {
                      const nextGroups = Number(e.target.value) || 2;
                      setConfig((prev) => ({
                        ...prev,
                        numGroups: nextGroups,
                        groupPlayType:
                          nextGroups < 4 && prev.groupPlayType === 'CROSS_GROUP_REVERSE'
                            ? 'CROSS_GROUP_SEQUENTIAL'
                            : prev.groupPlayType,
                      }));
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                  >
                    {validGroupCounts.map((g) => (
                      <option key={g} value={g}>
                        {g} Grupos
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="wizard-group-play"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Confrontos nos Grupos
                  </label>
                  <select
                    id="wizard-group-play"
                    value={
                      config.numGroups < 4 && config.groupPlayType === 'CROSS_GROUP_REVERSE'
                        ? 'CROSS_GROUP_SEQUENTIAL'
                        : config.groupPlayType
                    }
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        groupPlayType: e.target.value as FixtureConfig['groupPlayType'],
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                  >
                    <option value="WITHIN_GROUP">
                      {config.numGroups === 2
                        ? 'Dentro do próprio grupo (Grupo A x A · Grupo B x B)'
                        : 'Jogos dentro do próprio grupo'}
                    </option>
                    <option value="CROSS_GROUP_SEQUENTIAL">
                      {config.numGroups === 2
                        ? 'Um grupo contra o outro (Grupo A x Grupo B)'
                        : 'Um grupo contra o outro (Chave A x B, C x D)'}
                    </option>
                    {config.numGroups >= 4 && (
                      <option value="CROSS_GROUP_REVERSE">
                        Cruzado invertido (Chave A x D, B x C)
                      </option>
                    )}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="wizard-turns"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                2. Turnos
              </label>
              <select
                id="wizard-turns"
                value={config.turns}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    turns: Number(e.target.value) === 2 ? 2 : 1,
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
              >
                <option value={1}>1 Turno (Apenas Ida)</option>
                <option value={2}>2 Turnos (Ida e Volta)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="wizard-start-date"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                3. Data de Início (1ª Rodada)
              </label>
              <input
                id="wizard-start-date"
                type="date"
                value={config.startDate ?? getUpcomingSundayISO()}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    startDate: e.target.value || getUpcomingSundayISO(),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-white/10 space-y-3">
              <p className="text-xs font-semibold text-slate-300">
                4. Fase Final (Mata-Mata)
              </p>
              <label className="flex items-center gap-2.5 text-sm text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.playoffs}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, playoffs: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#22c55e] rounded"
                />
                <span>Haverá fase de mata-mata?</span>
              </label>

              {config.playoffs && (
                <div>
                  <label
                    htmlFor="wizard-qualifiers"
                    className="block text-xs text-slate-400 mb-1"
                  >
                    {config.format === 'ROUND_ROBIN'
                      ? 'Total de classificados:'
                      : 'Classificados por grupo:'}
                  </label>
                  <input
                    id="wizard-qualifiers"
                    type="number"
                    min={1}
                    max={16}
                    value={config.playoffTeamsPerGroup}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        playoffTeamsPerGroup: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm font-mono-num text-white"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Structure Preview */}
          <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#22c55e]" />
                <span>Pré-visualização da Estrutura</span>
              </h3>

              <div className="space-y-2.5 text-xs sm:text-sm divide-y divide-white/5">
                <div className="flex justify-between pt-1">
                  <span className="text-slate-400">Clubes Inscritos</span>
                  <span className="font-bold text-white tabular-nums">{clubCount}</span>
                </div>
                <div className="flex justify-between pt-2.5 gap-2">
                  <span className="text-slate-400">Início da 1ª Rodada</span>
                  <span className="font-bold text-[#22c55e] text-right capitalize">
                    {formattedStartDate}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-400">Formato Inicial</span>
                  <span className="font-bold text-white">{preview.formatText}</span>
                </div>
                {config.format === 'GROUP_STAGE' && (
                  <div className="flex justify-between pt-2.5 gap-2">
                    <span className="text-slate-400">Confrontos nos Grupos</span>
                    <span className="font-bold text-[#22c55e] text-right">
                      {preview.groupPlayText}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-400">Turnos</span>
                  <span className="font-bold text-white">{preview.turnsText}</span>
                </div>
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-400">Jogos da 1ª Fase</span>
                  <span className="font-bold text-white tabular-nums">
                    {preview.initialPhaseGames}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-400">Fase Final</span>
                  <span className="font-bold text-white text-right">
                    {preview.playoffDescription}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-400">Jogos da Fase Final</span>
                  <span className="font-bold text-white tabular-nums">
                    {preview.playoffPhaseGames}
                  </span>
                </div>
                <div className="flex justify-between pt-3 text-base">
                  <span className="font-bold text-[#22c55e]">Total de Jogos</span>
                  <span className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums">
                    {preview.totalGames}
                  </span>
                </div>
              </div>
            </div>

            {clubCount < 2 && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                Inscreva pelo menos 2 clubes neste campeonato antes de gerar a tabela.
              </p>
            )}

            {confirmReplace && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 space-y-2">
                <p>
                  Já existem partidas cadastradas neste campeonato. Gerar uma nova tabela
                  vai substituir as partidas atuais deste campeonato no Supabase. Confirmar?
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmReplace(false);
                  onClose();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white/5 text-xs sm:text-sm font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={generating || clubCount < 2}
                onClick={() => void handleGenerate()}
                className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-xs sm:text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Calendar className="w-4 h-4" />
                )}
                <span>
                  {confirmReplace
                    ? 'Confirmar e Substituir Tabela'
                    : 'Gerar Tabela e Salvar'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
