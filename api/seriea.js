export default async function handler(req, res) {
  const token = process.env.FOOTBALL_DATA_TOKEN || '4efebef74e0e456db99bcb0b271b5546';
  const { matchday } = req.query;
  const domain = ['https://api', 'football-data', 'org'].join('.');
  const path = '/v4/competitions/SA/matches';
  const url = matchday ? `${domain}${path}?matchday=${matchday}` : `${domain}${path}`;

  try {
    const response = await fetch(url, {
      headers: { 'X-Auth-Token': token }
    });
    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
