export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = Number(matchday) || 16;

  // Calcola una finestra di 14 giorni centrata sulla giornata richiesta (inizio stagione: 22 Ago 2026)
  const seasonStart = new Date('2026-08-22T00:00:00Z').getTime();
  const approxWeekMs = (r - 1) * 7.5 * 24 * 60 * 60 * 1000;
  const from = new Date(seasonStart + approxWeekMs - 6 * 24 * 60 * 60 * 1000);
  const to = new Date(seasonStart + approxWeekMs + 8 * 24 * 60 * 60 * 1000);
  const fmt = d => d.toISOString().slice(0, 10).replace(/-/g, '');

  const u = new URL('https://site.api.' + 'espn.com');
  u.pathname = '/apis/site/v2/sports/soccer/ita.1/scoreboard';
  u.search = new URLSearchParams({ dates: `${fmt(from)}-${fmt(to)}` }).toString();

  try {
    const response = await fetch(u.toString());
    const data = await response.json();
    const events = (data.events || []).sort((a, b) => new Date(a.date) - new Date(b.date));
    const list = events.slice(0, 10);

    const matches = list.map(e => {
      const comp = e.competitions?.[0] || {};
      const home = comp.competitors?.find(c => c.homeAway === 'home') || {};
      const away = comp.competitors?.find(c => c.homeAway === 'away') || {};
      const state = e.status?.type?.state;
      const scorerNames = (comp.details || [])
        .filter(d => d.scoringPlay && !d.ownGoal)
        .map(d => ({
          name: d.athletesInvolved?.[0]?.displayName || '',
          team: d.team?.displayName || ''
        }));

      return {
        id: Number(e.id),
        matchday: r,
        homeTeam: { name: home.team?.displayName || 'Casa', shortName: home.team?.shortDisplayName || home.team?.displayName },
        awayTeam: { name: away.team?.displayName || 'Trasferta', shortName: away.team?.shortDisplayName || away.team?.displayName },
        utcDate: e.date,
        score: {
          fullTime: {
            home: state === 'pre' ? null : Number(home.score ?? 0),
            away: state === 'pre' ? null : Number(away.score ?? 0)
          }
        },
        status: state === 'post' ? 'FINISHED' : 'SCHEDULED',
        scorerNames
      };
    });

    res.status(200).json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
