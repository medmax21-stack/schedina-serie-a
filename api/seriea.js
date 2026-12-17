export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = matchday || 16;
  const u = new URL('https://v3.' + 'football.api-sports.io');
  u.pathname = '/fixtures';
  u.search = new URLSearchParams({
    league: '135',
    season: '2026',
    round: `Regular Season - ${r}`
  }).toString();

  try {
    const response = await fetch(u.toString(), {
      headers: { 'x-apisports-key': 'export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = matchday || 16;
  const u = new URL('https://v3.' + 'football.api-sports.io');
  u.pathname = '/fixtures';
  u.search = new URLSearchParams({
    league: '135',
    season: '2026',
    round: `Regular Season - ${r}`
  }).toString();

  try {
    const response = await fetch(u.toString(), {
      headers: { 'x-apisports-key': 'INCOLLA_QUI_LA_TUA_CHIAVE' }
    });
    const json = await response.json();
    const list = json.response || [];
    const matches = list.map(item => ({
      id: item.fixture.id,
      matchday: Number(r),
      homeTeam: { name: item.teams.home.name, shortName: item.teams.home.name },
      awayTeam: { name: item.teams.away.name, shortName: item.teams.away.name },
      utcDate: item.fixture.date,
      score: {
        fullTime: {
          home: item.goals.home,
          away: item.goals.away
        }
      },
      status: item.fixture.status.short === 'FT' ? 'FINISHED' : 'SCHEDULED'
    }));
    res.status(200).json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
' }
    });
    const json = await response.json();
    const list = json.response || [];
    const matches = list.map(item => ({
      id: item.fixture.id,
      matchday: Number(r),
      homeTeam: { name: item.teams.home.name, shortName: item.teams.home.name },
      awayTeam: { name: item.teams.away.name, shortName: item.teams.away.name },
      utcDate: item.fixture.date,
      score: {
        fullTime: {
          home: item.goals.home,
          away: item.goals.away
        }
      },
      status: item.fixture.status.short === 'FT' ? 'FINISHED' : 'SCHEDULED'
    }));
    res.status(200).json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
