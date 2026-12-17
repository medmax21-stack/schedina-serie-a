export default async function handler(req, res) {
  const { matchday } = req.query;
  const u = new URL('https://api.' + 'football-data.org');
  u.pathname = '/v4/competitions/SA/matches';
  if (matchday) {
    u.search = new URLSearchParams({ matchday: String(matchday) }).toString();
  }

  try {
    const response = await fetch(u.toString(), {
      headers: { 'X-Auth-Token': '4efebef74e0e456db99bcb0b271b5546' }
    });
    const data = await response.json();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
