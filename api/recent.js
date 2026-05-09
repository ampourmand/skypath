const { createClient } = require('@supabase/supabase-js');

module.exports = async function handler(req, res) {
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    const { data, error } = await supabase
      .from('recent_searches')
      .select('flight_iata, searched_at')
      .order('searched_at', { ascending: false })
      .limit(5);

    if (error) {
      console.error('supabase error:', error.message);
      return res.status(200).json([]);
    }

    return res.status(200).json(data || []);
  } catch (err) {
    console.error('recent handler error:', err.message);
    return res.status(200).json([]);
  }
};
