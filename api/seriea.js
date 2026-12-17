export default async function handler(req, res) {
  const { matchday, all } = req.query;
  const r = Number(matchday) || 16;

  const months = [
    '20260801-20260831', '20260901-20260930', '20261001-20261031',
    '20261101-20261130', '20261201-20261231', '20270101-20270131',
    '20270201-20270228', '20270301-20270331', '20270401-20270430',
    '20270501-20270531'
  ];

  try {
    const pages = await Promise.all(months.map(async range => {
      const u = new URL('https://site.api.' + 'espn.com');
      u.pathname = '/apis/site/v2/sports/soccer/ita.1/scoreboard';
      u.search = new URLSearchParams({ limit: '100', dates: range }).toString();
      const resp = await fetch(u.toString());
      const json = await resp.json();
      return json.events || [];
    }));

    const uniqueMap = new Map();
    pages.flat().forEach(e => uniqueMap.set(e.id, e));
    const sorted = Array.from(uniqueMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date));

    const allFormatted = sorted.map((e, index) => {
      const comp = e.competitions?.[0] || {};
      const home = comp.competitors?.find(c => c.homeAway === 'home') || {};
      const away = comp.competitors?.find(c => c.homeAway === 'away') || {};
      const state = e.status?.type?.state;
      const calcMatchday = Math.floor(index / 10) + 1;

      return {
        id: Number(e.id),
        matchday: calcMatchday,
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
        scorerNames: []
      };
    });

    if (all === '1') {
      return res.status(200).json({ matches: allFormatted });
    }

    // Per singola giornata scarica anche i marcatori
    const targetList = sorted.slice((r - 1) * 10, r * 10);
    const matchesWithScorers = await Promise.all(targetList.map(async e => {
      const base = allFormatted.find(x => x.id === Number(e.id));
      const comp = e.competitions?.[0] || {};
      const scorerNames = (comp.details || [])
        .filter(d => d.scoringPlay && !d.ownGoal)
        .map(d => ({
          name: d.athletesInvolved?.[0]?.displayName || '',
          team: d.team?.displayName || ''
        }));
      return { ...base, scorerNames };
    }));

    res.status(200).json({ matches: matchesWithScorers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
