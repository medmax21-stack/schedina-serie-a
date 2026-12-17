import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Trophy, Calendar, Shield, LogOut } from 'lucide-react';
import AdminTab from './AdminTab.jsx';
import MatchCard from './MatchCard.jsx';

const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
const ROLE_POINTS = { P: 6, D: 4, C: 3, A: 2 };

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('schedina');
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [authError, setAuthError] = useState('');
  const [matches, setMatches] = useState([]);
  const [allMatches, setAllMatches] = useState([]);
  const [players, setPlayers] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [leaderboard, setLeaderboard] = useState([]);
  const [matchday, setMatchday] = useState(1);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); if (session) loadUserData(session.user.id); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); if (s) loadUserData(s.user.id); });
    return () => subscription.unsubscribe();
  }, []);

  async function loadUserData(uid) {
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', uid).single();
    setProfile(prof);
    fetchAllData(uid);
  }

  async function fetchAllData(uid = session?.user?.id) {
        const { data: mData } = await supabase.from('matches').select('*').order('kickoff', { ascending: true });
    if (mData && mData.length > 0) {
      const currentMd = Math.max(...mData.map(m => m.matchday));
      const currentMatches = mData.filter(m => m.matchday === currentMd);
      const lastKickoff = Math.max(...currentMatches.map(m => new Date(m.kickoff).getTime()));
      const fourHoursMs = 4 * 60 * 60 * 1000;

      if (Date.now() > lastKickoff + fourHoursMs && currentMd < 38) {
        await syncSerieAMatches(currentMd);
        await syncSerieAMatches(currentMd + 1);
        return;
      }
      setAllMatches(mData);
      setMatches(currentMatches);
      setMatchday(currentMd);
    }
    const { data: pData } = await supabase.from('players').select('*').order('name');
    if (pData) setPlayers(pData);
    const { data: lData } = await supabase.from('profiles').select('*').order('total_points', { ascending: false });
    if (lData) setLeaderboard(lData);
    if (uid) {
      const { data: predData } = await supabase.from('predictions').select('*').eq('user_id', uid);
      if (predData) {
        const map = {};
        predData.forEach(p => { map[p.match_id] = { type: p.pred_type, value: p.pred_value, points: p.points_earned }; });
        setPredictions(map);
      }
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError('');
    if (isRegister) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return setAuthError(error.message);
      if (data.user) {
        const { count } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
        await supabase.from('profiles').insert({ id: data.user.id, username: username || email.split('@')[0], is_admin: count === 0 });
        loadUserData(data.user.id);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError('Credenziali non valide');
    }
  }

  async function savePrediction(matchId, type, value) {
    if (!value) return;
    setPredictions({ ...predictions, [matchId]: { type, value } });
    await supabase.from('predictions').upsert({ user_id: session.user.id, match_id: matchId, pred_type: type, pred_value: String(value) }, { onConflict: 'user_id,match_id' });
  }

    async function syncSerieAMatches(targetMatchday) {
    setLoading(true);
    try {
      const res = await fetch(`/api/seriea?matchday=${targetMatchday}`);
      const data = await res.json();
      if (data.matches) {
        const formatted = data.matches.map(m => {
          const autoIds = [];
          (m.scorerNames || []).forEach(sc => {
            const parts = sc.name.toLowerCase().split(' ');
            const last = parts[parts.length - 1];
            const tClean = sc.team.toLowerCase().replace(/^ac |^as |^fc |^us |^ssc |^ss |^uc | fc$| calcio$/g, '').trim();
            const found = players.find(p => {
              const pName = p.name.toLowerCase();
              const pTeam = p.team.toLowerCase();
              const teamOk = tClean.includes(pTeam) || pTeam.includes(tClean.slice(0, 4));
              return teamOk && (pName.includes(last) || last.includes(pName.split(' ')[0]));
            });
            if (found && !autoIds.includes(String(found.id))) autoIds.push(String(found.id));
          });

          const row = {
            id: m.id, matchday: m.matchday, home_team: m.homeTeam.shortName || m.homeTeam.name,
            away_team: m.awayTeam.shortName || m.awayTeam.name, kickoff: m.utcDate,
            home_score: m.score.fullTime.home, away_score: m.score.fullTime.away, status: m.status
          };
          if (autoIds.length > 0) row.scorers = autoIds;
          return row;
        });
        await supabase.from('matches').upsert(formatted);
        await calculateAllPoints();
        setMsg(`Giornata ${targetMatchday}, marcatori e classifica aggiornati!`);
      }
    } catch { setMsg('Errore API'); }
    setLoading(false);
  }


  async function handleCSVUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    const text = await file.text();
        const lines = text.split(/\r?\n/).slice(1);
    const parsed = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      const cols = line.split(/[;,]/).map(c => c.replace(/"/g, '').trim());
      let name = '', team = '', role = '';
      if (['P', 'D', 'C', 'A'].includes(cols[5])) {
        name = cols[1]; team = cols[3]; role = cols[5];
      } else if (['P', 'D', 'C', 'A'].includes(cols[1])) {
        role = cols[1]; name = cols[3]; team = cols[4];
      } else if (['P', 'D', 'C', 'A'].includes(cols[2])) {
        name = cols[0]; team = cols[1]; role = cols[2];
      }
      if (name && team && ['P', 'D', 'C', 'A'].includes(role)) parsed.push({ name, team, role });
    }
    if (parsed.length > 0) {
      await supabase.from('players').delete().neq('id', 0);
      const { error } = await supabase.from('players').insert(parsed);
      if (error) {
        setMsg('Errore DB: ' + error.message);
      } else {
        await fetchAllData();
        setMsg(`Caricati ${parsed.length} calciatori!`);
      }
       } else setMsg('Formato CSV non valido');
    setLoading(false);
  }

  async function toggleScorer(match, playerId) {

    const current = match.scorers || [];
    const pid = String(playerId);
    const updated = current.includes(pid) ? current.filter(x => x !== pid) : [...current, pid];
    await supabase.from('matches').update({ scorers: updated }).eq('id', match.id);
    fetchAllData();
  }

    
async function calculateAllPoints() {
    setLoading(true);
    const { data: allMatches } = await supabase.from('matches').select('*');
    const { data: allPreds } = await supabase.from('predictions').select('*');
    const { data: allPlayers } = await supabase.from('players').select('*');
    const playerMap = Object.fromEntries((allPlayers || []).map(p => [String(p.id), p]));
    const userTotals = {};
    for (const pred of (allPreds || [])) {
      const m = allMatches.find(x => x.id === pred.match_id);
      let pts = 0;
      if (m && m.status === 'FINISHED' && m.home_score !== null) {
        if (pred.pred_type === '1X2') {
          const sign = m.home_score > m.away_score ? '1' : m.home_score < m.away_score ? '2' : 'X';
          if (pred.pred_value === sign) pts = 1;
        } else if (pred.pred_type === 'EXACT' && pred.pred_value === `${m.home_score}-${m.away_score}`) pts = 4;
        else if (pred.pred_type === 'SCORER' && (m.scorers || []).includes(pred.pred_value)) {
          pts = playerMap[pred.pred_value] ? ROLE_POINTS[playerMap[pred.pred_value].role] : 2;
        }
      }
      await supabase.from('predictions').update({ points_earned: pts }).eq('id', pred.id);
      userTotals[pred.user_id] = (userTotals[pred.user_id] || 0) + pts;
    }
    for (const [uid, tot] of Object.entries(userTotals)) {
      await supabase.from('profiles').update({ total_points: tot }).eq('id', uid);
    }
    await fetchAllData();
    setMsg('Classifica aggiornata!');
    setLoading(false);
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-center text-emerald-400 mb-6">TotoAmici Serie A</h1>
          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && <input type="text" placeholder="Soprannome" required value={username} onChange={e => setUsername(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />}
            <input type="email" placeholder="Email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />
            <input type="password" placeholder="Password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />
            {authError && <p className="text-rose-400 text-sm">{authError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold">{isRegister ? 'Registrati' : 'Entra'}</button>
          </form>
          <button onClick={() => setIsRegister(!isRegister)} className="w-full mt-4 text-sm text-slate-400">{isRegister ? 'Hai già un account? Accedi' : 'Crea un account'}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <div className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800 px-4 py-3 flex justify-between items-center">
        <div><h1 className="font-bold text-emerald-400">TotoAmici</h1><p className="text-xs text-slate-400">{profile?.username} • {profile?.total_points || 0} pt</p></div>
        <button onClick={() => supabase.auth.signOut()} className="p-2 text-slate-400"><LogOut className="w-5 h-5" /></button>
      </div>

      {msg && <div className="m-4 p-3 rounded-xl bg-emerald-500/20 text-emerald-300 text-sm flex justify-between"><span>{msg}</span><button onClick={() => setMsg('')}>✕</button></div>}

      {tab === 'schedina' && (
        <div className="p-4 max-w-lg mx-auto space-y-4">
                  <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg">Giornata {matchday}</h2>
            <select
              value={matchday}
              onChange={e => {
                const md = Number(e.target.value);
                setMatchday(md);
                setMatches(allMatches.filter(m => m.matchday === md));
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-emerald-400 font-bold"
            >
              {[...new Set(allMatches.map(m => m.matchday))].sort((a, b) => b - a).map(md => (
                <option key={md} value={md}>Giornata {md}</option>
              ))}
            </select>
          </div>

          {matches.map(m => (
            <MatchCard key={m.id} m={m} pred={predictions[m.id] || { type: '1X2', value: '' }} players={players}
              onChangeType={(id, t) => setPredictions({ ...predictions, [id]: { type: t, value: '' } })}
              onSave={savePrediction} />
          ))}
        </div>
      )}

            {tab === 'classifica' && (
        <div className="p-4 max-w-lg mx-auto space-y-3">
          <h2 className="text-lg font-bold">Classifica</h2>
          {leaderboard.map((u, idx) => (
            <div key={u.id} className="flex justify-between bg-slate-900 border border-slate-800 p-4 rounded-2xl">
              <span className="font-bold">{idx + 1}. {u.username}</span>
              <span className="text-emerald-400 font-bold">{u.total_points} pt</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'admin' && profile?.is_admin && (
        <AdminTab
          matchday={matchday}
          setMatchday={setMatchday}
          syncSerieAMatches={syncSerieAMatches}
          loading={loading}
          players={players}
          handleCSVUpload={handleCSVUpload}
          matches={matches}
          toggleScorer={toggleScorer}
          calculateAllPoints={calculateAllPoints}
        />
      )}

      <div className="fixed bottom-0 inset-x-0 bg-slate-900 border-t border-slate-800 flex justify-around py-2.5">
        <button onClick={() => setTab('schedina')} className="text-xs font-bold text-emerald-400">Schedina</button>
        <button onClick={() => setTab('classifica')} className="text-xs font-bold text-slate-300">Classifica</button>
        {profile?.is_admin && <button onClick={() => setTab('admin')} className="text-xs font-bold text-amber-400">Admin</button>}
      </div>
    </div>
  );
}

