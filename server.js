import express from 'express';
import { calculateVedic, calculateHumanDesign } from 'natalengine';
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

// Сворачивание числа до аркана (1-22)
function reduceTo22(num) {
  let n = Math.abs(num);
  while (n > 22) {
    n = String(n).split('').reduce((a, b) => a + parseInt(b, 10), 0);
  }
  return n === 0 ? 22 : n;
}

// Расчет Матрицы Судьбы (классическая формула)
function calculateMatrix(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  
  const dayArcana = reduceTo22(day);
  const monthArcana = reduceTo22(month);
  const yearArcana = reduceTo22(year);
  
  const center = reduceTo22(dayArcana + monthArcana + yearArcana);
  
  // Кармический хвост: три аркана (день, месяц, год)
  const karmicTail = [dayArcana, monthArcana, yearArcana];
  
  // Блокировка (точка d) — сумма дня и месяца
  const blockage = reduceTo22(dayArcana + monthArcana);
  
  // Предназначения (упрощенные)
  const personal = reduceTo22(dayArcana + monthArcana);
  const social = reduceTo22(monthArcana + yearArcana);
  const spiritual = reduceTo22(dayArcana + yearArcana);
  
  return {
    day: dayArcana,
    month: monthArcana,
    year: yearArcana,
    center: center,
    blockage: blockage,
    karmicTail: karmicTail,
    personal: personal,
    social: social,
    spiritual: spiritual
  };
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

    const vedic = calculateVedic(date, decimalHour, timezoneOffset, lat, lon);
    const hd = calculateHumanDesign(date, decimalHour, timezoneOffset);
    
    // Математический расчет Матрицы Судьбы
    const matrix = calculateMatrix(date);

    // Расчет на 1 минуту вперед для ретроградности
    const decimalHourFuture = decimalHour + (1 / 60);
    const vedicFuture = calculateVedic(date, decimalHourFuture, timezoneOffset, lat, lon);

    const ascendantSignIndex = vedic.positions?.ascendant?.rashi?.index || 1;

    const retroPlanets = [];
    const planetsData = Object.keys(vedic.positions || {})
      .filter(key => key !== 'ascendant' && key !== 'midheaven')
      .map(key => {
        const p = vedic.positions[key];
        const pFuture = vedicFuture.positions[key];
        
        let isRetro = false;
        if (key === 'rahu' || key === 'ketu') {
          isRetro = true;
        } else if (pFuture && pFuture.longitude < p.longitude) {
          isRetro = true;
        }

        const planetSignIndex = p.rashi?.index || 1;
        const house = ((planetSignIndex - ascendantSignIndex + 12) % 12) + 1;

        if (isRetro) {
           retroPlanets.push(`${p.rashi?.name || key} (${key.toUpperCase()})`);
        }

        return {
          name: key.toUpperCase(),
          sign: p.rashi?.name || "Неизвестно",
          degree: p.degree || "0",
          nakshatra: p.nakshatra?.name || "Неизвестно",
          house: house,
          status: isRetro ? "R (ретроградная)" : "прямая"
        };
    });

    const result = {
      vedic: {
        ascendant: {
          sign: vedic.positions?.ascendant?.rashi?.name || "Неизвестно",
          degree: vedic.positions?.ascendant?.degree || "0",
          nakshatra: vedic.positions?.ascendant?.nakshatra?.name || "Неизвестно",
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
      destinyMatrix: matrix
    };

    res.json({ ok: true, data: result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
