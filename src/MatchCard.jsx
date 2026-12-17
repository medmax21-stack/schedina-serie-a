import React from 'react';
import { CheckCircle2 } from 'lucide-react';

const ROLE_POINTS = { P: 6, D: 4, C: 3, A: 2 };
const ROLE_ORDER = { P: 1, D: 2, C: 3, A: 4 };

function matchTeam(apiTeam, csvTeam) {
  const a = apiTeam.toLowerCase().replace(/^ac |^as |^fc |^us |^ssc |^ss |^uc | fc$| calcio$/g, '').trim();
  const c = csvTeam.toLowerCase().trim();
  return a.includes(c) || c.includes(a.slice(0, 4));
}

function sortByRole(list) {
  return [...list].sort((a, b) => {
    const diff = (ROLE_ORDER[a.role] || 9) - (ROLE_ORDER[b.role] || 9);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}

export default function MatchCard({ m, pred, players, onChangeType, onSave }) {
  const isLocked = m.status === 'FINISHED';
  const homePlayers = sortByRole(players.filter(p => matchTeam(m.home_team, p.team)));
  const awayPlayers = sortByRole(players.filter(p => matchTeam(m.away_team, p.team)));
  const allSorted = sortByRole(players);
  const parts = (pred.value || '').split('-');

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div className="flex justify-between text-xs text-slate-400">
        <span>{new Date(m.kickoff).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
        <span className={isLocked ? 'text-amber-400' : 'text-emerald-400'}>
          {isLocked ? `${m.home_score}-${m.away_score}` : 'Aperta'}
        </span>
      </div>

      <div className="flex justify-between font-bold">
        <span>{m.home_team}</span>
        <span className="text-slate-500 text-xs">VS</span>
        <span>{m.away_team}</span>
      </div>

      <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl text-xs">
        <button disabled={isLocked} onClick={() => onChangeType(m.id, '1X2')} className={`py-1.5 rounded-lg ${pred.type === '1X2' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400'}`}>1X2 (1pt)</button>
        <button disabled={isLocked} onClick={() => onChangeType(m.id, 'SCORER')} className={`py-1.5 rounded-lg ${pred.type === 'SCORER' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400'}`}>Gol (2-6pt)</button>
        <button disabled={isLocked} onClick={() => onChangeType(m.id, 'EXACT')} className={`py-1.5 rounded-lg ${pred.type === 'EXACT' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400'}`}>Esatto (4pt)</button>
      </div>

      {pred.type === '1X2' && (
        <div className="grid grid-cols-3 gap-2">
          {['1', 'X', '2'].map(s => (
            <button key={s} disabled={isLocked} onClick={() => onSave(m.id, '1X2', s)} className={`py-2 rounded-xl font-bold border ${pred.value === s ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' : 'bg-slate-800 border-slate-700'}`}>{s}</button>
          ))}
        </div>
      )}

      {pred.type === 'EXACT' && (
        <div className="flex items-center justify-center gap-3">
          <input type="number" min="0" disabled={isLocked} value={parts[0] || ''} onChange={e => onSave(m.id, 'EXACT', `${e.target.value}-${parts[1] || '0'}`)} className="w-16 text-center py-2 rounded-xl bg-slate-800 border border-slate-700 font-bold" />
          <span>-</span>
          <input type="number" min="0" disabled={isLocked} value={parts[1] || ''} onChange={e => onSave(m.id, 'EXACT', `${parts[0] || '0'}-${e.target.value}`)} className="w-16 text-center py-2 rounded-xl bg-slate-800 border border-slate-700 font-bold" />
        </div>
      )}

      {pred.type === 'SCORER' && (
        <select disabled={isLocked} value={pred.value} onChange={e => onSave(m.id, 'SCORER', e.target.value)} className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white">
          <option value="">-- Scegli Marcatore --</option>
          {homePlayers.length > 0 && (
            <optgroup label={`🏠 ${m.home_team}`}>
              {homePlayers.map(p => (
                <option key={p.id} value={p.id}>[{p.role}] {p.name} (+{ROLE_POINTS[p.role]}pt)</option>
              ))}
            </optgroup>
          )}
          {awayPlayers.length > 0 && (
            <optgroup label={`✈️ ${m.away_team}`}>
              {awayPlayers.map(p => (
                <option key={p.id} value={p.id}>[{p.role}] {p.name} (+{ROLE_POINTS[p.role]}pt)</option>
              ))}
            </optgroup>
          )}
          {homePlayers.length === 0 && awayPlayers.length === 0 && allSorted.map(p => (
            <option key={p.id} value={p.id}>[{p.role}] {p.name} ({p.team}) (+{ROLE_POINTS[p.role]}pt)</option>
          ))}
        </select>
      )}

      {pred.value && (
        <div className="flex items-center gap-1 text-xs text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" /> Salvata {m.status === 'FINISHED' ? `• ${pred.points || 0} pt` : ''}
        </div>
      )}
    </div>
  );
}
