const $ = id => document.getElementById(id);

// Open-Meteo weather codes
function describe(code) {
  if (code === 0) return '☀️ Clear sky';
  if (code <= 3) return '⛅ Partly cloudy or overcast';
  if (code <= 48) return '🌫️ Fog';
  if (code <= 57) return '🌦️ Drizzle';
  if (code <= 67) return '🌧️ Rain';
  if (code <= 77) return '❄️ Snow';
  if (code <= 82) return '🌧️ Rain showers';
  if (code <= 86) return '🌨️ Snow showers';
  return '⛈️ Thunderstorm';
}

// fetch() only rejects on network failure, so check the HTTP status too
async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`The weather service returned error ${res.status}.`);
  return res.json();
}

async function getWeather(city) {
  const geo = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`);
  const place = geo.results?.[0];
  if (!place) throw new Error(`No city found called "${city}". Check the spelling.`);
  const data = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto');
  return { place, data };
}

function el(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function render({ place, data }) {
  const { current: c, current_units: u, daily: d } = data;
  $('place').textContent = [place.name, place.admin1, place.country].filter(Boolean).join(', ');
  $('summary').textContent = `${describe(c.weather_code)}, local time ${c.time.slice(11)}`;
  const metrics = [
    ['Temperature', `${c.temperature_2m} ${u.temperature_2m}`],
    ['Feels like', `${c.apparent_temperature} ${u.apparent_temperature}`],
    ['Humidity', `${c.relative_humidity_2m}${u.relative_humidity_2m}`],
    ['Wind speed', `${c.wind_speed_10m} ${u.wind_speed_10m}`]
  ];
  $('metrics').replaceChildren(...metrics.map(([name, value]) => {
    const box = document.createElement('div');
    box.append(el('dt', name), el('dd', value));
    return box;
  }));
  $('days').replaceChildren(...d.time.map((date, i) => {
    const day = new Date(`${date}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const li = el('li', '');
    li.append(el('strong', day), el('div', describe(d.weather_code[i])),
      el('div', `${d.temperature_2m_min[i]}° to ${d.temperature_2m_max[i]}°C`));
    return li;
  }));
  $('result').hidden = false;
}

let latest = 0; // ignore replies from older searches

async function search(city) {
  const id = ++latest;
  $('status').textContent = 'Loading…';
  $('result').hidden = true;
  try {
    const weather = await getWeather(city);
    if (id !== latest) return;
    render(weather);
    $('status').textContent = '';
  } catch (err) {
    if (id !== latest) return;
    $('status').textContent =
      err.name === 'TimeoutError' ? 'The request timed out. Try again.' :
      err instanceof TypeError ? 'Could not load the weather. Check your internet connection.' :
      err.message;
  }
}

$('form').addEventListener('submit', e => {
  e.preventDefault();
  const city = $('city').value.trim();
  if (city) search(city);
});

search('Chennai');
