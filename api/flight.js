const { createClient } = require('@supabase/supabase-js');

module.exports = async function handler(req, res) {
  const { flight_iata } = req.query;

  if (!flight_iata) {
    return res.status(400).json({ error: 'flight_iata is required' });
  }

  const key = process.env.AVIATIONSTACK_KEY;
  if (!key) {
    return res.status(500).json({ error: 'AVIATIONSTACK_KEY not set' });
  }

  let data;
  try {
    const upstream = await fetch(
      `https://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${encodeURIComponent(flight_iata.toUpperCase())}`
    );
    data = await upstream.json();
  } catch (err) {
    return res.status(502).json({ error: 'Failed to reach Aviationstack', details: err.message });
  }

  if (data.error) {
    return res.status(502).json(data);
  }

  // save to Supabase in background, don't let a DB failure break the response
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    await supabase.from('recent_searches').insert({
      flight_iata: flight_iata.toUpperCase(),
      searched_at: new Date().toISOString()
    });
  } catch (err) {
    console.error('supabase write failed:', err.message);
  }

  return res.status(200).json(data);
};
