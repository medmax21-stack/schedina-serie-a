export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = Number(matchday) || 16;
  const u = new URL('https://site.api.' + 'espn.com');
  u.pathname = '/apis/site/v2/sports/soccer/ita.1/scoreboard';
  u.search = new URLSearchParams({ limit: '100', dates: '20260801-20270630' }).toString();

  try {
    const response = await fetch(u.toString());
    const data = await response.json();
    const events = data.events || [];
    const filtered = events.filter(e => Number(e.week?.number) === r);
    const list = filtered.length > 0 ? filtered : events.slice(0, 10);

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
        matchday: Number(e.week?.number) || r,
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
