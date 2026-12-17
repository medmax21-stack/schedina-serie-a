import React from 'react';
import { RefreshCw } from 'lucide-react';

const ROLE_POINTS = { P: 6, D: 4, C: 3, A: 2 };
const ROLE_COLORS = {
  P: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  D: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  C: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
  A: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
};

export default function AdminTab({
  matchday, setMatchday, syncSerieAMatches, loading,
  players, handleCSVUpload, matches, toggleScorer, calculateAllPoints
}) {
  const safePlayers = Array.isArray(players) ? players : [];
  const safeMatches = Array.isArray(matches) ? matches : [];

  return (
    <div className="p-4 max-w-lg mx-auto space-y-6">
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
        <h3 className="font-bold text-emerald-400">1. Sincronizza Giornata Serie A</h3>
        <div className="flex gap-2">
          <input type="number" min="1" max="38" value={matchday || 16} onChange={e => setMatchday(e.target.value)}
            className="w-20 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-center font-bold text-white" />
          <button disabled={loading} onClick={() => syncSerieAMatches(matchday)}
            className="flex-1 py-2 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4" /> Scarica Partite
                    <button disabled={loading} onClick={() => syncSerieAMatches('all')}
          className="w-full py-2 px-4 rounded-xl bg-sky-500 text-slate-950 font-bold">
          Scarica Intero Campionato (38 Giornate)
        </button>
          </button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
        <h3 className="font-bold text-emerald-400">2. Carica Listone Fantacalcio (CSV)</h3>
        <p className="text-xs text-slate-400">Carica il file CSV da Leghe Fantacalcio ({safePlayers.length} giocatori in archivio).</p>
        <input type="file" accept=".csv,.txt" onChange={handleCSVUpload}
          className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-emerald-500 file:text-slate-950 file:font-bold" />
      </div>
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-4">
        <h3 className="font-bold text-emerald-400">3. Segna Marcatori e Calcola Punti</h3>
        {safeMatches.map(m => (
          <div key={m.id} className="border-b border-slate-800 pb-3 space-y-2">
            <div className="text-sm font-bold">{m.home_team} - {m.away_team} ({m.home_score ?? '-'}:{m.away_score ?? '-'})</div>
            <select onChange={e => { if (e.target.value) toggleScorer(m, e.target.value); e.target.value = ''; }}
              className="w-full p-2 rounded-lg bg-slate-800 text-xs text-white">
              <option value="">+ Aggiungi marcatore...</option>
              {safePlayers.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.team} - {p.role})</option>
              ))}
            </select>
            <div className="flex flex-wrap gap-1">
              {(m.scorers || []).map(sid => {
                const pl = safePlayers.find(x => String(x.id) === sid);
                return pl ? (
                  <span key={sid} onClick={() => toggleScorer(m, sid)}
                    className={`text-xs px-2 py-0.5 rounded border cursor-pointer ${ROLE_COLORS[pl.role]}`}>
                    {pl.name} ({ROLE_POINTS[pl.role]}pt) X
                  </span>
                ) : null;
              })}
            </div>
          </div>
        ))}
        <button disabled={loading} onClick={calculateAllPoints}
          className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold">
          Ricalcola Punti e Aggiorna Classifica
        </button>
      </div>
    </div>
  );
}
