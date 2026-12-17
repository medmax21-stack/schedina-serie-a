export default async function handler(req, res) {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  const { matchday } = req.query;
  const url = matchday 
    ? `https://football-data.org{matchday}`
    : `https://football-data.org`;

  try {
    const response = await fetch(url, {
      headers: { 'X-Auth-Token': token }
    });
    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: 'Errore caricamento partite Serie A' });
  }
}
