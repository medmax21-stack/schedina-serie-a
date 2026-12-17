export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = matchday || 16;
  const headers = { 'x-apisports-key': 'c826427e3d115798de8c90c53f622f52' };

  const u = new URL('https://v3.' + 'football.api-sports.io');
  u.pathname = '/fixtures';
  u.search = new URLSearchParams({
    league: '135',
    season: '2024',
    round: `Regular Season - ${r}`
  }).toString();

  try {
    const response = await fetch(u.toString(), { headers });
    const json = await response.json();
    const list = json.response || [];

    const matches = await Promise.all(list.map(async item => {
      const isFinished = item.fixture.status.short === 'FT';
      let scorerNames = [];

      if (isFinished && (item.goals.home > 0 || item.goals.away > 0)) {
        try {
          const evUrl = new URL('https://v3.' + 'football.api-sports.io');
          evUrl.pathname = '/fixtures/events';
          evUrl.search = new URLSearchParams({ fixture: String(item.fixture.id), type: 'Goal' }).toString();
          const evRes = await fetch(evUrl.toString(), { headers });
          const evJson = await evRes.json();
          scorerNames = (evJson.response || [])
            .filter(e => e.detail !== 'Missed Penalty' && e.detail !== 'Own Goal')
            .map(e => ({ name: e.player?.name || '', team: e.team?.name || '' }));
        } catch {}
      }

      return {
        id: item.fixture.id,
        matchday: Number(r),
        homeTeam: { name: item.teams.home.name, shortName: item.teams.home.name },
        awayTeam: { name: item.teams.away.name, shortName: item.teams.away.name },
        utcDate: item.fixture.date,
        score: { fullTime: { home: item.goals.home, away: item.goals.away } },
        status: isFinished ? 'FINISHED' : 'SCHEDULED',
        scorerNames
      };
    }));

    res.status(200).json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
