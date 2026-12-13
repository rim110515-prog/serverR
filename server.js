import express from 'express';
import { calculateVedic, calculateHumanDesign } from 'natalengine';
import { fromDate } from 'destiny-matrix-core';
import { find } from 'geo-tz';

const app = express();
app.use(express.json());

async function getCoordinates(placeName) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(placeName)}&format=json&limit=1`;
    const response = await fetch(url, { headers: { 'User-Agent': 'AstroCalcService/1.0' } });
    const data = await response.json();
    if (data && data.length > 0) return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
    return null;
  } catch (e) { return null; }
}

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, birth_place } = req.body;
    const cleanTime = time.substring(0, 5);
    const [hours, minutes] = cleanTime.split(':').map(Number);
    const decimalHour = hours + minutes / 60;

    let coords = await getCoordinates(birth_place) || { lat: 55.7558, lon: 37.6173 };
    const { lat, lon } = coords;

    const tzArray = find(lat, lon);
    const timeZone = (tzArray && tzArray.length > 0) ? tzArray[0] : 'Europe/Moscow';
    
    // Считаем оффсет
    let timezoneOffset = 3;
    try {
        const formatter = new Intl.DateTimeFormat('en-US', { timeZone: timeZone, timeZoneName: 'longOffset' });
        const parts = formatter.formatToParts(new Date(`${date}T${cleanTime}:00Z`));
        const offsetPart = parts.find(p => p.type === 'timeZoneName');
        if (offsetPart) {
          const match = offsetPart.value.match(/GMT([+-])(\d{2}):(\d{2})/);
          if (match) {
            const sign = match[1] === '-' ? -1 : 1;
            timezoneOffset = sign * (parseInt(match[2], 10) + parseInt(match[3], 10) / 60);
          }
        }
    } catch(e) {}

    // ОТЛАДКА: Смотрим, что РЕАЛЬНО возвращают функции
    let vedicRaw, hdRaw, matrixRaw;
    try { vedicRaw = calculateVedic(date, decimalHour, timezoneOffset, lat, lon); } catch (e) { vedicRaw = { error: e.message }; }
    try { hdRaw = calculateHumanDesign(date, decimalHour, timezoneOffset); } catch (e) { hdRaw = { error: e.message }; }
    try { matrixRaw = fromDate(date); } catch (e) { matrixRaw = { error: e.message }; }

    // Возвращаем сырые данные для анализа
    res.json({ 
      ok: true, 
      data: {
        inputs: { date, cleanTime, decimalHour, timezoneOffset, lat, lon, timeZone },
        raw_vedic: vedicRaw,
        raw_hd: hdRaw,
        raw_matrix: matrixRaw
      } 
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Debug server running on port ${PORT}`));
