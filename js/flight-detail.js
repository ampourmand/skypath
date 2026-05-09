let flightChart = null;

function getIataFromUrl() {
  return new URLSearchParams(window.location.search).get('iata') || '';
}

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

// converts ISO time to minutes since midnight UTC for the chart
function toMins(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function minsToLabel(m) {
  if (m === null || m === undefined) return 'N/A';
  const h = Math.floor(m / 60) % 24;
  const min = m % 60;
  return `${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')} UTC`;
}

function getStatus(flight) {
  const s = (flight.flight_status || '').toLowerCase();
  const delay = flight.departure?.delay || flight.arrival?.delay || 0;

  if (s === 'cancelled') return { label: 'Cancelled', cls: 'bg-red-500 text-white' };
  if (s === 'active') return { label: 'In Flight', cls: 'bg-sky-500 text-white' };
  if (s === 'landed') {
    return delay > 0
      ? { label: `Landed · ${delay}m late`, cls: 'bg-yellow-400 text-slate-900' }
      : { label: 'Landed On Time', cls: 'bg-green-500 text-white' };
  }
  if (s === 'scheduled') {
    return delay > 0
      ? { label: `Delayed ${delay}m`, cls: 'bg-yellow-400 text-slate-900' }
      : { label: 'On Time', cls: 'bg-green-500 text-white' };
  }
  return { label: s || 'Unknown', cls: 'bg-slate-500 text-white' };
}

function renderChart(flight) {
  const dep = flight.departure || {};
  const arr = flight.arrival || {};

  const depSched = toMins(dep.scheduled);
  const depEst = toMins(dep.estimated);
  const depActual = toMins(dep.actual);
  const arrSched = toMins(arr.scheduled);
  const arrEst = toMins(arr.estimated);
  const arrActual = toMins(arr.actual);

  const ctx = document.getElementById('flightChart').getContext('2d');
  if (flightChart) flightChart.destroy();

  if (depSched === null && arrSched === null) {
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('No time data available for this flight', ctx.canvas.width / 2, 80);
    return;
  }

  flightChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Departure', 'Arrival'],
      datasets: [
        { label: 'Scheduled', data: [depSched, arrSched], backgroundColor: 'rgba(14,165,233,0.8)', borderRadius: 4 },
        { label: 'Estimated', data: [depEst, arrEst], backgroundColor: 'rgba(234,179,8,0.8)', borderRadius: 4 },
        { label: 'Actual', data: [depActual, arrActual], backgroundColor: 'rgba(34,197,94,0.8)', borderRadius: 4 }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top' },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${minsToLabel(ctx.parsed.x)}`
          }
        }
      },
      scales: {
        x: {
          ticks: { callback: v => minsToLabel(v), maxTicksLimit: 5 },
          title: { display: true, text: 'Time (UTC)' }
        }
      }
    }
  });
}

function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val || '—';
}

function renderFlight(flight) {
  const { label, cls } = getStatus(flight);
  const dep = flight.departure || {};
  const arr = flight.arrival || {};

  setEl('flightTitle', `${flight.flight?.iata || '—'}, ${flight.airline?.name || '—'}`);
  setEl('flightDate', formatDate(flight.flight_date + 'T00:00:00Z'));

  const badge = document.getElementById('statusBadge');
  if (badge) { badge.textContent = label; badge.className = `px-5 py-2 rounded-full text-sm font-bold ${cls}`; }

  setEl('depAirport', dep.airport);
  setEl('depIata', dep.iata);
  setEl('depGate', dep.gate ? `Gate ${dep.gate}` : null);
  setEl('depTerminal', dep.terminal ? `Terminal ${dep.terminal}` : null);
  setEl('depScheduled', formatTime(dep.scheduled));
  setEl('depEstimated', formatTime(dep.estimated));
  setEl('depActual', formatTime(dep.actual));
  setEl('depDelay', dep.delay ? `+${dep.delay} min` : 'None');

  setEl('arrAirport', arr.airport);
  setEl('arrIata', arr.iata);
  setEl('arrGate', arr.gate ? `Gate ${arr.gate}` : null);
  setEl('arrTerminal', arr.terminal ? `Terminal ${arr.terminal}` : null);
  setEl('arrScheduled', formatTime(arr.scheduled));
  setEl('arrEstimated', formatTime(arr.estimated));
  setEl('arrActual', formatTime(arr.actual));
  setEl('arrDelay', arr.delay ? `+${arr.delay} min` : 'None');
  setEl('arrBaggage', arr.baggage ? `Carousel ${arr.baggage}` : null);
  setEl('aircraftReg', flight.aircraft?.registration || 'Not available');

  renderChart(flight);
}

function showError(msg) {
  document.getElementById('loadingState').classList.add('hidden');
  document.getElementById('errorState').classList.remove('hidden');
  setEl('errorMessage', msg);
}

document.addEventListener('DOMContentLoaded', async () => {
  const iata = getIataFromUrl();

  if (!iata) {
    showError('No flight number in URL. Go back and search for a flight.');
    return;
  }

  document.getElementById('pageTitle').textContent = `SkyPath, ${iata}`;
  document.getElementById('iataDisplay').textContent = iata;

  try {
    // fetch 3, load flight data for the detail page
    const res = await fetch(`/api/flight?flight_iata=${encodeURIComponent(iata)}`);
    const json = await res.json();

    if (!res.ok || json.error) {
      showError(`Could not load ${iata}. The flight may not exist.`);
      return;
    }

    const flights = json.data;
    if (!flights || flights.length === 0) {
      showError(`No data found for ${iata}.`);
      return;
    }

    document.getElementById('loadingState').classList.add('hidden');
    document.getElementById('flightContent').classList.remove('hidden');
    renderFlight(flights[0]);
  } catch (e) {
    showError('Network error. Check your connection and try again.');
  }
});
