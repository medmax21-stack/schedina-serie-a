import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Trophy, Calendar, Shield, LogOut, RefreshCw, Upload, CheckCircle2, Lock } from 'lucide-react';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const ROLE_POINTS = { P: 6, D: 4, C: 3, A: 2 };
const ROLE_COLORS = {
  P: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  D: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  C: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
  A: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
};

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
  const [players, setPlayers] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [leaderboard, setLeaderboard] = useState([]);
  const [matchday, setMatchday] = useState(1);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadUserData(session.user.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadUserData(session.user.id);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadUserData(userId) {
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', userId).single();
    setProfile(prof);
    fetchAllData(userId);
  }

  async function fetchAllData(userId = session?.user?.id) {
    const { data: mData } = await supabase.from('matches').select('*').order('kickoff', { ascending: true });
    if (mData && mData.length > 0) {
      setMatches(mData);
      setMatchday(mData[0].matchday);
    }
    const { data: pData } = await supabase.from('players').select('*').order('name');
    if (pData) setPlayers(pData);

    const { data: lData } = await supabase.from('profiles').select('*').order('total_points', { ascending: false });
    if (lData) setLeaderboard(lData);

    if (userId) {
      const { data: predData } = await supabase.from('predictions').select('*').eq('user_id', userId);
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
        await supabase.from('profiles').insert({
          id: data.user.id,
          username: username || email.split('@')[0],
          is_admin: count === 0
        });
        loadUserData(data.user.id);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError('Credenziali non valide');
    }
  }

  async function savePrediction(matchId, type, value) {
    if (!value) return;
    const newPreds = { ...predictions, [matchId]: { type, value } };
    setPredictions(newPreds);
    await supabase.from('predictions').upsert({
      user_id: session.user.id,
      match_id: matchId,
      pred_type: type,
      pred_value: String(value)
    }, { onConflict: 'user_id,match_id' });
  }

  async function syncSerieAMatches(targetMatchday) {
    setLoading(true);
    setMsg('Scaricamento partite Serie A...');
    try {
      const res = await fetch(`/api/seriea?matchday=${targetMatchday}`);
      const data = await res.json();
      if (data.matches) {
        const formatted = data.matches.map(m => ({
          id: m.id,
          matchday: m.matchday,
          home_team: m.homeTeam.shortName || m.homeTeam.name,
          away_team: m.awayTeam.shortName || m.awayTeam.name,
          kickoff: m.utcDate,
          home_score: m.score.fullTime.home,
          away_score: m.score.fullTime.away,
          status: m.status
        }));
        await supabase.from('matches').upsert(formatted);
        await fetchAllData();
        setMsg(`Giornata ${targetMatchday} aggiornata!`);
      }
    } catch (err) {
      setMsg('Errore sincronizzazione API');
    }
    setLoading(false);
  }

  async function handleCSVUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    const text = await file.text();
    const lines = text.split('\n').slice(1);
    const parsed = [];
    for (const line of lines) {
      const cols = line.split(/[;,]/).map(c => c.replace(/"/g, '').trim());
      let name = '', team = '', role = '';
      if (['P', 'D', 'C', 'A'].includes(cols[1])) {
        role = cols[1]; name = cols[3]; team = cols[4];
      } else if (['P', 'D', 'C', 'A'].includes(cols[2])) {
        name = cols[0]; team = cols[1]; role = cols[2];
      }
      if (name && team && ['P', 'D', 'C', 'A'].includes(role)) {
        parsed.push({ name, team, role });
      }
    }
    if (parsed.length > 0) {
      await supabase.from('players').delete().neq('id', 0);
      await supabase.from('players').insert(parsed);
      await fetchAllData();
      setMsg(`Caricati ${parsed.length} calciatori!`);
    } else {
      setMsg('Formato CSV non riconosciuto. Usa colonne: Nome;Squadra;Ruolo (P/D/C/A)');
    }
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
          const realSign = m.home_score > m.away_score ? '1' : m.home_score < m.away_score ? '2' : 'X';
          if (pred.pred_value === realSign) pts = 1;
        } else if (pred.pred_type === 'EXACT') {
          if (pred.pred_value === `${m.home_score}-${m.away_score}`) pts = 4;
        } else if (pred.pred_type === 'SCORER') {
          if ((m.scorers || []).includes(pred.pred_value)) {
            const pl = playerMap[pred.pred_value];
            pts = pl ? ROLE_POINTS[pl.role] : 2;
          }
        }
      }
      await supabase.from('predictions').update({ points_earned: pts }).eq('id', pred.id);
      userTotals[pred.user_id] = (userTotals[pred.user_id] || 0) + pts;
    }

    for (const [uid, tot] of Object.entries(userTotals)) {
      await supabase.from('profiles').update({ total_points: tot }).eq('id', uid);
    }
    await fetchAllData();
    setMsg('Punti e Classifica aggiornati!');
    setLoading(false);
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-center gap-2 text-emerald-400 mb-6">
            <Trophy className="w-8 h-8" />
            <h1 className="text-2xl font-bold text-white">TotoAmici Serie A</h1>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && (
              <input type="text" placeholder="Nome / Soprannome" required value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />
            )}
            <input type="email" placeholder="Email" required value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />
            <input type="password" placeholder="Password (min. 6 caratteri)" required value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white" />
            {authError && <p className="text-rose-400 text-sm">{authError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold">
              {isRegister ? 'Registrati e Gioca' : 'Entra'}
            </button>
          </form>
          <button onClick={() => setIsRegister(!isRegister)} className="w-full mt-4 text-sm text-slate-400 hover:text-white">
            {isRegister ? 'Hai già un account? Accedi' : 'Prima volta? Crea un account'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
