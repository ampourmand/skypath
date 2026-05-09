let map;
let currentMarker = null;

// cache geocoding results so we don't hit Nominatim twice for the same airport
const geocodeCache = {};

function initMap() {
  map = L.map('map', { center: [20, 0], zoom: 2 });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);
}

// use OpenStreetMap Nominatim to turn an airport name into coordinates
async function getAirportCoords(airportName) {
  if (geocodeCache[airportName]) return geocodeCache[airportName];

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(airportName)}&format=json&limit=1`
    );
    const data = await res.json();
    if (data.length > 0) {
      const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      geocodeCache[airportName] = coords;
      return coords;
    }
  } catch (e) {
    console.log('geocode failed for', airportName);
  }
  return null;
}

async function getMarkerCoords(flight) {
  // live coords only available on paid Aviationstack plan
  if (flight.live && flight.live.latitude != null) {
    return [flight.live.latitude, flight.live.longitude];
  }

  // if landed show arrival airport, otherwise departure
  const useArrival = flight.flight_status === 'landed';
  const airport = useArrival ? flight.arrival : flight.departure;

  if (airport && airport.airport) {
    return await getAirportCoords(airport.airport);
  }
  return null;
}

function planeIcon(isGround) {
  const emoji = isGround ? '🛬' : '✈️';
  return L.divIcon({
    html: `<div style="font-size:24px;line-height:1">${emoji}</div>`,
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18]
  });
}

function placeMarker(lat, lng, label, isGround) {
  if (currentMarker) map.removeLayer(currentMarker);
  currentMarker = L.marker([lat, lng], { icon: planeIcon(isGround) })
    .addTo(map)
    .bindPopup(`<strong>${label}</strong>`)
    .openPopup();
  map.flyTo([lat, lng], 7, { duration: 1.5 });
}

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });
}

function getStatus(flight) {
  const s = (flight.flight_status || '').toLowerCase();
  const delay = (flight.departure?.delay) || (flight.arrival?.delay) || 0;

  if (s === 'cancelled') return { label: 'Cancelled', bg: '#ef4444', color: '#fff' };
  if (s === 'active') return { label: 'In Flight', bg: '#0ea5e9', color: '#fff' };
  if (s === 'landed') {
    if (delay > 0) return { label: `Landed · ${delay}m late`, bg: '#eab308', color: '#0f172a' };
    return { label: 'Landed On Time', bg: '#22c55e', color: '#fff' };
  }
  if (s === 'scheduled') {
    if (delay > 0) return { label: `Delayed ${delay}m`, bg: '#eab308', color: '#0f172a' };
    return { label: 'On Time', bg: '#22c55e', color: '#fff' };
  }
  return { label: s || 'Unknown', bg: '#64748b', color: '#fff' };
}

function renderArrivalCard(flight) {
  const { label, bg, color } = getStatus(flight);
  const dep = flight.departure || {};
  const arr = flight.arrival || {};
  const flightNum = flight.flight?.iata || 'N/A';
  const airline = flight.airline?.name || '';

  const depDelay = dep.delay ? `<span style="color:#eab308">(+${dep.delay}m)</span>` : '';
  const arrDelay = arr.delay ? `<span style="color:#eab308">(+${arr.delay}m)</span>` : '';
  const baggage = arr.baggage ? `<div style="font-size:11px;color:#94a3b8;margin-top:4px">🧳 Baggage Carousel ${arr.baggage}</div>` : '';

  const depGate = dep.gate ? `<div style="font-size:11px;color:#94a3b8;margin-top:4px">Gate ${dep.gate}${dep.terminal ? ' · Terminal ' + dep.terminal : ''}</div>` : '';
  const arrGate = arr.gate ? `<div style="font-size:11px;color:#94a3b8;margin-top:4px">Gate ${arr.gate}${arr.terminal ? ' · Terminal ' + arr.terminal : ''}</div>` : '';

  const html = `
    <div class="arrival-card-wrapper slide-up" id="arrivalCardWrapper">
      <div style="background:#fff;border-radius:20px 20px 0 0;padding:20px 20px 24px;box-shadow:0 -8px 40px rgba(0,0,0,0.25)">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px">
          <div>
            <div style="font-size:24px;font-weight:800;color:#0f172a">${flightNum}</div>
            <div style="font-size:13px;color:#64748b;margin-top:3px">${airline}</div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
            <span style="background:${bg};color:${color};padding:4px 12px;border-radius:9999px;font-size:11px;font-weight:700">${label}</span>
            <a href="flight.html?iata=${flightNum}" style="font-size:12px;color:#0ea5e9;font-weight:600;text-decoration:none">View Full Details →</a>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div style="background:#f8fafc;border-radius:14px;padding:14px">
            <div style="font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.07em;margin-bottom:8px">Departure</div>
            <div style="font-size:12px;font-weight:600;color:#334155;line-height:1.3">${dep.airport || '—'}</div>
            <div style="font-size:22px;font-weight:800;color:#0ea5e9">${dep.iata || '—'}</div>
            ${depGate}
            <div style="margin-top:10px;font-size:11px;color:#94a3b8">
              Scheduled <span style="color:#334155;font-weight:600">${formatTime(dep.scheduled)}</span><br>
              Actual <span style="color:#334155;font-weight:600">${formatTime(dep.actual || dep.estimated)}</span> ${depDelay}
            </div>
          </div>
          <div style="background:#f8fafc;border-radius:14px;padding:14px">
            <div style="font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.07em;margin-bottom:8px">Arrival</div>
            <div style="font-size:12px;font-weight:600;color:#334155;line-height:1.3">${arr.airport || '—'}</div>
            <div style="font-size:22px;font-weight:800;color:#0ea5e9">${arr.iata || '—'}</div>
            ${arrGate}
            <div style="margin-top:10px;font-size:11px;color:#94a3b8">
              Scheduled <span style="color:#334155;font-weight:600">${formatTime(arr.scheduled)}</span><br>
              Estimated <span style="color:#334155;font-weight:600">${formatTime(arr.estimated || arr.actual)}</span> ${arrDelay}
            </div>
            ${baggage}
          </div>
        </div>
        <div style="text-align:center;margin-top:10px">
          <button onclick="document.getElementById('arrivalCardWrapper').remove()" style="font-size:11px;color:#cbd5e1;background:none;border:none;cursor:pointer">✕ Dismiss</button>
        </div>
      </div>
    </div>`;

  document.getElementById('arrivalCardWrapper')?.remove();
  document.body.insertAdjacentHTML('beforeend', html);
}

async function loadRecentSearches() {
  try {
    // fetch 1, load recent searches on page load
    const res = await fetch('/api/recent');
    const data = await res.json();

    const container = document.getElementById('recentChipsContainer');
    const chips = document.getElementById('recentChips');

    if (!Array.isArray(data) || data.length === 0) {
      container.classList.add('hidden');
      return;
    }

    // deduplicate by iata so same flight doesn't show twice
    const seen = new Set();
    const unique = data.filter(item => {
      if (seen.has(item.flight_iata)) return false;
      seen.add(item.flight_iata);
      return true;
    });

    chips.innerHTML = unique.map(item =>
      `<button class="chip" onclick="searchFlight('${item.flight_iata}')">${item.flight_iata}</button>`
    ).join('');
    container.classList.remove('hidden');
  } catch (e) {
    console.log('could not load recent searches');
  }
}

async function searchFlight(iata) {
  const query = iata.trim().toUpperCase();
  document.getElementById('flightInput').value = query;
  document.getElementById('loadingOverlay').classList.remove('hidden');

  try {
    // fetch 2, search for the flight
    const res = await fetch(`/api/flight?flight_iata=${encodeURIComponent(query)}`);
    const json = await res.json();

    if (!res.ok || json.error) {
      alert(`Could not find flight ${query}. Check the flight number and try again.`);
      return;
    }

    const flights = json.data;
    if (!flights || flights.length === 0) {
      alert(`No data found for ${query}.`);
      return;
    }

    const flight = flights[0];
    const flightNum = flight.flight?.iata || query;
    const airline = flight.airline?.name || '';
    const isGround = flight.flight_status === 'landed' || flight.flight_status === 'scheduled' || flight.live?.is_ground === true;

    const coords = await getMarkerCoords(flight);
    if (coords) {
      placeMarker(coords[0], coords[1], `${flightNum}${airline ? ' · ' + airline : ''}`, isGround);
    }

    renderArrivalCard(flight);
    await loadRecentSearches();
  } catch (e) {
    console.error(e);
    alert('Something went wrong. Please try again.');
  } finally {
    document.getElementById('loadingOverlay').classList.add('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initMap();
  loadRecentSearches(); // load recent searches on page load

  document.getElementById('searchForm').addEventListener('submit', e => {
    e.preventDefault();
    const val = document.getElementById('flightInput').value;
    if (val.trim()) searchFlight(val);
  });
});
