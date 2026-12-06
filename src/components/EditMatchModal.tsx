import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  isRefereeOfficialPerfil,
  isTableOfficialPerfil,
} from '../lib/ligaFullUtils';
import { Partida } from '../types/league';

interface EditMatchModalProps {
  match: Partida | null;
  onClose: () => void;
}

export const EditMatchModal: React.FC<EditMatchModalProps> = ({ match, onClose }) => {
  const {
    times,
    perfis,
    ligaMeta,
    updateMatchDetails,
    showToast,
  } = useLeague();

  const initialDate = useMemo(() => {
    if (!match?.data_hora) return { date: '', time: '15:00' };
    try {
      const dt = new Date(match.data_hora);
      if (Number.isNaN(dt.getTime())) return { date: '', time: '15:00' };
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      const hh = String(dt.getHours()).padStart(2, '0');
      const min = String(dt.getMinutes()).padStart(2, '0');
      return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
    } catch {
      return { date: '', time: '15:00' };
    }
  }, [match]);

  const existingExtra = match ? ligaMeta.matchExtraById[match.id] : undefined;

  const [location, setLocation] = useState(match?.local_campo ?? 'A definir');
  const [date, setDate] = useState(initialDate.date);
  const [time, setTime] = useState(initialDate.time);
  const [homeId, setHomeId] = useState(match?.time_casa_id ?? '');
  const [awayId, setAwayId] = useState(match?.time_fora_id ?? '');
  const [refereeId, setRefereeId] = useState(existingExtra?.refereeId ?? '');
  const [assistant1Id, setAssistant1Id] = useState(existingExtra?.assistant1Id ?? '');
  const [assistant2Id, setAssistant2Id] = useState(existingExtra?.assistant2Id ?? '');
  const [tableOfficialId, setTableOfficialId] = useState(
    existingExtra?.tableOfficialId ?? ''
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!match) return;
    setLocation(match.local_campo ?? 'A definir');
    setDate(initialDate.date);
    setTime(initialDate.time);
    setHomeId(match.time_casa_id ?? '');
    setAwayId(match.time_fora_id ?? '');
    setRefereeId(existingExtra?.refereeId ?? '');
    setAssistant1Id(existingExtra?.assistant1Id ?? '');
    setAssistant2Id(existingExtra?.assistant2Id ?? '');
    setTableOfficialId(existingExtra?.tableOfficialId ?? '');
  }, [
    existingExtra?.assistant1Id,
    existingExtra?.assistant2Id,
    existingExtra?.refereeId,
    existingExtra?.tableOfficialId,
    initialDate.date,
    initialDate.time,
    match,
  ]);

  if (!match) return null;

  const champClubs = times.filter(
    (t) => !match.campeonato_id || t.campeonato_id === match.campeonato_id
  );
  const refereesList = perfis.filter((p) =>
    isRefereeOfficialPerfil(p, ligaMeta.officialExtraByPerfilId)
  );
  const tableOfficialsList = perfis.filter((p) =>
    isTableOfficialPerfil(p, ligaMeta.officialExtraByPerfilId)
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const iso =
        date && time ? new Date(`${date}T${time}:00`).toISOString() : match.data_hora;
      await updateMatchDetails({
        partidaId: match.id,
        localCampo: location,
        dataHora: iso,
        refereeId,
        assistant1Id,
        assistant2Id,
        tableOfficialId,
        timeCasaId: homeId,
        timeForaId: awayId,
      });
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar jogo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editar Detalhes do Jogo"
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        className="w-full sm:max-w-lg bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Editar Detalhes do Jogo
            </h2>
            <p className="text-xs text-slate-400">
              Rodada {match.rodada} · Local, horário e escala de arbitragem
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-match-home"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Mandante
            </label>
            <select
              id="edit-match-home"
              value={homeId}
              onChange={(e) => setHomeId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            >
              {(champClubs.length > 0 ? champClubs : times).map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === awayId}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="edit-match-away"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Visitante
            </label>
            <select
              id="edit-match-away"
              value={awayId}
              onChange={(e) => setAwayId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            >
              {(champClubs.length > 0 ? champClubs : times).map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === homeId}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="edit-match-location"
            className="block text-xs font-medium text-slate-300 mb-1"
          >
            Local / Campo
          </label>
          <input
            id="edit-match-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Ex: Estádio Ciccillo Matarazzo"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-match-date"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Data
            </label>
            <input
              id="edit-match-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label
              htmlFor="edit-match-time"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Hora
            </label>
            <input
              id="edit-match-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
          </div>
        </div>

        <div className="border-t border-white/10 pt-3 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#22c55e]">
              Escala de Arbitragem & Mesário
            </p>
            <p className="text-[11px] text-slate-400">
              Árbitro, Bandeira 1 e Bandeira 2 listam apenas os árbitros cadastrados; Mesário lista apenas os representantes da liga.
            </p>
          </div>
          <div>
            <label
              htmlFor="edit-match-referee"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Árbitro Principal
            </label>
            <select
              id="edit-match-referee"
              value={refereeId}
              onChange={(e) => setRefereeId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            >
              <option value="">
                {refereesList.length === 0
                  ? 'Nenhum árbitro cadastrado em Árbitros'
                  : 'Não definido'}
              </option>
              {refereesList.map((o) => (
                <option
                  key={o.id}
                  value={o.id}
                  disabled={o.id === assistant1Id || o.id === assistant2Id}
                >
                  {o.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-match-a1"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Bandeira 1 (Árbitro Assistente)
              </label>
              <select
                id="edit-match-a1"
                value={assistant1Id}
                onChange={(e) => setAssistant1Id(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
              >
                <option value="">
                  {refereesList.length === 0
                    ? 'Nenhum árbitro cadastrado'
                    : 'Não definido'}
                </option>
                {refereesList.map((o) => (
                  <option
                    key={o.id}
                    value={o.id}
                    disabled={o.id === refereeId || o.id === assistant2Id}
                  >
                    {o.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="edit-match-a2"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Bandeira 2 (Árbitro Assistente)
              </label>
              <select
                id="edit-match-a2"
                value={assistant2Id}
                onChange={(e) => setAssistant2Id(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
              >
                <option value="">
                  {refereesList.length === 0
                    ? 'Nenhum árbitro cadastrado'
                    : 'Não definido'}
                </option>
                {refereesList.map((o) => (
                  <option
                    key={o.id}
                    value={o.id}
                    disabled={o.id === refereeId || o.id === assistant1Id}
                  >
                    {o.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-match-table"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Mesário (Representante da Liga · Súmula)
            </label>
            <select
              id="edit-match-table"
              value={tableOfficialId}
              onChange={(e) => setTableOfficialId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            >
              <option value="">
                {tableOfficialsList.length === 0
                  ? 'Nenhum mesário cadastrado em Mesários'
                  : 'Não definido'}
              </option>
              {tableOfficialsList.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400 mt-1">
              Apenas o mesário selecionado acima (ou o Admin da Liga) poderá editar esta súmula; outros mesários só poderão visualizar.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-white/5 text-sm font-semibold text-slate-300 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Salvar Detalhes</span>
          </button>
        </div>
      </form>
    </div>
  );
};
