export default async function handler(req, res) {
  const { matchday } = req.query;
  const r = matchday || 16;
    const u = new URL('https://www.' + 'thesportsdb.com');
  u.pathname = '/api/v1/json/3/eventsround.php';
  u.search = new URLSearchParams({ id: '4332', r: String(r), s: '2026-2027' }).toString();
  const url = u.toString();

  try {
    const response = await fetch(url);
    const data = await response.json();
    const events = data.events || [];
    const matches = events.map(e => ({
      id: Number(e.idEvent),
      matchday: Number(e.intRound),
      homeTeam: { name: e.strHomeTeam, shortName: e.strHomeTeam },
      awayTeam: { name: e.strAwayTeam, shortName: e.strAwayTeam },
      utcDate: e.strTimestamp || (e.dateEvent + 'T15:00:00Z'),
      score: {
        fullTime: {
          home: e.intHomeScore !== null ? Number(e.intHomeScore) : null,
          away: e.intAwayScore !== null ? Number(e.intAwayScore) : null
        }
      },
      status: e.strStatus === 'Match Finished' ? 'FINISHED' : 'SCHEDULED'
    }));
    res.status(200).json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
