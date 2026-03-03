const W = {
  0:'☀️ Clear', 1:'🌤 Mainly Clear', 2:'⛅ Partly Cloudy', 3:'☁️ Overcast',
  45:'🌫 Foggy', 48:'🌫 Foggy',
  51:'🌦 Drizzle', 53:'🌦 Drizzle', 55:'🌧 Heavy Drizzle',
  61:'🌧 Light Rain', 63:'🌧 Rain', 65:'🌧 Heavy Rain',
  71:'🌨 Light Snow', 73:'❄️ Snow', 75:'❄️ Heavy Snow',
  80:'🌦 Showers', 81:'🌧 Showers', 82:'⛈ Heavy Showers',
  95:'⛈ Thunderstorm', 99:'⛈ Hail Storm'
};

const dirs = ['N','NE','E','SE','S','SW','W','NW'];

const icon = c => (W[c] || '🌡 Unknown').split(' ')[0];
const desc = c => (W[c] || 'Unknown').split(' ').slice(1).join(' ');

function go() {
  load(document.getElementById('inp').value.trim());
}

async function load(city) {
  if (!city) return;
  document.getElementById('inp').value = city;
  document.getElementById('status').textContent = 'Loading...';
  document.getElementById('result').style.display = 'none';

  try {
    // Step 1: Geocode city name → lat/lon
    const geo = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&format=json`
    ).then(r => r.json());

    if (!geo.results?.length) {
      document.getElementById('status').textContent = 'City not found.';
      return;
    }

    const { latitude: lat, longitude: lon, name, country } = geo.results[0];

    // Step 2: Fetch weather data
    const data = await fetch(
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,visibility,uv_index` +
      `&hourly=temperature_2m,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto&forecast_days=7`
    ).then(r => r.json());

    render(name, country, data);

  } catch {
    document.getElementById('status').textContent = 'Network error.';
  }
}

function render(name, country, d) {
  const c = d.current;

  // Hero
  document.getElementById('city').textContent = `${name}, ${country}`;
  document.getElementById('temp').textContent = `${Math.round(c.temperature_2m)}°`;
  document.getElementById('desc').textContent =
    `${icon(c.weather_code)} ${desc(c.weather_code)} · Feels like ${Math.round(c.apparent_temperature)}°C`;

  // Stats
  document.getElementById('stats').innerHTML = [
    ['💧', 'Humidity',    `${c.relative_humidity_2m}%`],
    ['💨', 'Wind',        `${Math.round(c.wind_speed_10m)} km/h ${dirs[Math.round(c.wind_direction_10m / 45) % 8]}`],
    ['☀️', 'UV Index',    c.uv_index],
    ['👁', 'Visibility',  `${(c.visibility / 1000).toFixed(1)} km`]
  ].map(([i, l, v]) =>
    `<div class="stat"><div class="stat-label">${i} ${l}</div><div class="stat-val">${v}</div></div>`
  ).join('');

  // Hourly (next 24h)
  const now = new Date();
  const hrs = d.hourly.time
    .map((t, i) => ({ t: new Date(t), temp: d.hourly.temperature_2m[i], code: d.hourly.weather_code[i] }))
    .filter(h => h.t >= now)
    .slice(0, 24);

  document.getElementById('hourly').innerHTML = hrs.map((h, i) =>
    `<div class="hcard ${i === 0 ? 'now' : ''}">
      <div class="htime">${i === 0 ? 'NOW' : h.t.getHours().toString().padStart(2, '0') + ':00'}</div>
      <div class="hicon">${icon(h.code)}</div>
      <div class="htemp">${Math.round(h.temp)}°</div>
    </div>`
  ).join('');

  // 7-day
  const dn = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const mx = Math.max(...d.daily.temperature_2m_max);
  const mn = Math.min(...d.daily.temperature_2m_min);

  document.getElementById('daily').innerHTML = d.daily.time.map((t, i) => {
    const day = new Date(t);
    const lbl = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dn[day.getDay()];
    const hi  = Math.round(d.daily.temperature_2m_max[i]);
    const lo  = Math.round(d.daily.temperature_2m_min[i]);
    const bw  = Math.max(10, Math.round(((hi - mn) / (mx - mn)) * 100));
    return `<div class="drow">
      <div class="dname">${lbl}</div>
      <div class="dicon">${icon(d.daily.weather_code[i])}</div>
      <div class="dbar-wrap"><div class="dbar" style="width:${bw}%"></div></div>
      <div class="dtemps">${lo}° / <b>${hi}°</b></div>
    </div>`;
  }).join('');

  document.getElementById('status').textContent = '';
  document.getElementById('result').style.display = 'block';
}

// Auto-load on start
window.onload = () => load('Bengaluru');