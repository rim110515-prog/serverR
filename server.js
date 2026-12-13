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

    // ВОТ ЗДЕСЬ БЫЛА ОШИБКА: правильный порядок (дата, время, часовой_пояс, широта, долгота)
    const vedic = calculateVedic(date, decimalHour, timezoneOffset, lat, lon);
    const hd = calculateHumanDesign(date, decimalHour, timezoneOffset);
    
    // Матрица принимает строку
    const matrix = fromDate(date);

    // Безопасный парсинг ретроградности
    const retroPlanets = [];
    const planetsData = (vedic.planets || []).map(p => {
      // Проверяем все возможные варианты флага от библиотеки
      const isRetro = p.isRetrograde === true || p.retrograde === true || p.R === true || (p.speed !== undefined && p.speed < 0);
      
      if (isRetro) retroPlanets.push(p.name);

      return {
        name: p.name,
        sign: p.sign,
        degree: p.degree,
        nakshatra: p.nakshatra,
        house: p.house,
        status: isRetro ? "R (ретроградная)" : "прямая"
      };
    });

    const result = {
      vedic: {
        ascendant: {
          sign: vedic.ascendant?.sign || "Неизвестно",
          degree: vedic.ascendant?.degree || "0",
          nakshatra: vedic.ascendant?.nakshatra || "Неизвестно",
          house: 1
        },
        retrograde_planets: retroPlanets.length > 0 ? retroPlanets : ["Нет ретроградных планет"],
        planets: planetsData,
        yogas: vedic.yogas || []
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
        day: matrix.points?.day,
        month: matrix.points?.month,
        year: matrix.points?.year,
        personal: matrix.points?.personal,
        social: matrix.points?.social,
        spiritual: matrix.points?.spiritual,
        center: matrix.points?.center,
        blockage: matrix.points?.blockage,
        karmicTail: matrix.points?.karmicTail
      }
    };

    res.json({ ok: true, data: result });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
