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

function getTimezoneOffset(timeZone, date) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', { timeZone: timeZone, timeZoneName: 'longOffset' });
    const parts = formatter.formatToParts(date);
    const offsetPart = parts.find(p => p.type === 'timeZoneName');
    if (offsetPart) {
      const match = offsetPart.value.match(/GMT([+-])(\d{2}):(\d{2})/);
      if (match) {
        const sign = match[1] === '-' ? -1 : 1;
        return sign * (parseInt(match[2], 10) + parseInt(match[3], 10) / 60);
      }
    }
    return 0;
  } catch (e) { return 3; }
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
    const timezoneOffset = getTimezoneOffset(timeZone, new Date(`${date}T${cleanTime}:00Z`));

    // ДИАГНОСТИКА: Ловим ошибку Ведической астрологии
    let vedic = {};
    let vedicError = null;
    try {
        vedic = calculateVedic(date, decimalHour, timezoneOffset, lat, lon);
    } catch (e) {
        vedicError = e.message || String(e);
        console.error("VEDIC ERROR:", e);
    }

    // ДИАГНОСТИКА: Ловим ошибку Матрицы
    let matrix = {};
    let matrixError = null;
    try {
        matrix = fromDate(date);
    } catch (e) {
        matrixError = e.message || String(e);
        console.error("MATRIX ERROR:", e);
    }

    const hd = calculateHumanDesign(date, decimalHour, timezoneOffset);

    // Если библиотека вернула пустоту, но ошибки нет - значит неправильные аргументы
    const result = {
      vedic: {
        error: vedicError,
        raw: vedic, // Отдаем сырой ответ библиотеки!
        ascendant: {
          sign: vedic?.ascendant?.sign || "Неизвестно",
          degree: vedic?.ascendant?.degree || "0",
          nakshatra: vedic?.ascendant?.nakshatra || "Неизвестно",
          house: 1
        },
        retrograde_planets: [],
        planets: vedic?.planets || [],
        yogas: vedic?.yogas || []
      },
      humanDesign: {
        type: hd.type?.name || hd.type,
        profile: hd.profile,
        authority: hd.authority?.name || hd.authority,
        strategy: hd.strategy,
        falseSelf: hd.notSelf,
        signature: hd.signature,
        definition: hd.definition,
        cross: hd.incarnationCross?.name || hd.cross,
        channels: hd.channels
      },
      destinyMatrix: {
        error: matrixError,
        raw: matrix, // Отдаем сырой ответ библиотеки!
        day: matrix?.points?.day,
        month: matrix?.points?.month,
        year: matrix?.points?.year
      }
    };

    res.json({ ok: true, data: result });
  } catch (error) {
    console.error("SERVER ERROR:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
