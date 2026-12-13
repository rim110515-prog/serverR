import express from 'express';
import { calculateVedic, calculateHumanDesign } from 'natalengine';
import { fromDate } from 'destiny-matrix-core';
import { find } from 'geo-tz';

const app = express();
app.use(express.json());

// Вспомогательная функция для получения координат через Nominatim
async function getCoordinates(placeName) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(placeName)}&format=json&limit=1`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'AstroCalcService/1.0 (contact: admin@example.com)' }
    });
    const data = await response.json();
    if (data && data.length > 0) {
      return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
    }
    return null;
  } catch (e) {
    console.error('Geocoding error:', e);
    return null;
  }
}

// Безопасное вычисление смещения часового пояса
function getTimezoneOffset(timeZone, date) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone,
      timeZoneName: 'longOffset',
    });
    const parts = formatter.formatToParts(date);
    const offsetPart = parts.find(p => p.type === 'timeZoneName');
    if (offsetPart) {
      const match = offsetPart.value.match(/GMT([+-])(\d{2}):(\d{2})/);
      if (match) {
        const sign = match[1] === '-' ? -1 : 1;
        const hours = parseInt(match[2], 10);
        const minutes = parseInt(match[3], 10);
        return sign * (hours + minutes / 60);
      }
    }
    return 0;
  } catch (e) {
    console.error('Timezone offset calculation failed:', e);
    return 3; // Фоллбэк (Москва)
  }
}

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, birth_place } = req.body;
    
    // Отрезаем секунды, если они есть (например, 13:28:00 -> 13:28)
    const cleanTime = time.substring(0, 5); 
    const [hours, minutes] = cleanTime.split(':').map(Number);
    const decimalHour = hours + minutes / 60;

    // 1. Определяем координаты по названию места рождения
    let coords = await getCoordinates(birth_place);
    if (!coords) {
      console.warn(`Геокодер не нашел "${birth_place}". Используем Москву по умолчанию.`);
      coords = { lat: 55.7558, lon: 37.6173 }; 
    }
    const { lat, lon } = coords;

    // 2. Определяем часовой пояс по координатам
    const tzArray = find(lat, lon);
    const timeZone = (tzArray && tzArray.length > 0) ? tzArray[0] : 'Europe/Moscow';

    // 3. Вычисляем смещение часового пояса для конкретной даты рождения
    // Используем cleanTime, чтобы избежать ошибки Invalid time value
    const birthDateObj = new Date(`${date}T${cleanTime}:00Z`); 
    const timezoneOffset = getTimezoneOffset(timeZone, birthDateObj);
    
    console.log(`Расчет: ${birth_place}, lat: ${lat}, lon: ${lon}, TZ: ${timeZone}, Offset: ${timezoneOffset}`);

    // 4. Астрологические расчеты
    const vedic = calculateVedic(date, decimalHour, timezoneOffset, lat, lon);
    const hd = calculateHumanDesign(date, decimalHour, timezoneOffset);
    const matrix = fromDate(date);

    const result = {
      vedic: {
        ascendant: {
          sign: vedic.ascendant?.sign || "Неизвестно",
          degree: vedic.ascendant?.degree || "0",
          nakshatra: vedic.ascendant?.nakshatra || "Неизвестно",
          house: 1
        },
        planets: (vedic.planets || []).map(p => ({
          name: p.name,
          sign: p.sign,
          degree: p.degree,
          nakshatra: p.nakshatra,
          house: p.house,
          retrograde: p.isRetrograde || false
        })),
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
    console.error('Calculation error:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
