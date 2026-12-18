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

function reduceTo22(num) {
  let n = Math.abs(num);
  while (n > 22) n = String(n).split('').reduce((a, b) => a + parseInt(b, 10), 0);
  return n === 0 ? 22 : n;
}

function calculateMatrix(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const dayArcana = reduceTo22(day);
  const monthArcana = reduceTo22(month);
  const yearArcana = reduceTo22(year);
  const center = reduceTo22(dayArcana + monthArcana + yearArcana);
  const karmicTail = [dayArcana, monthArcana, yearArcana];
  const blockage = reduceTo22(dayArcana + monthArcana);
  const personal = reduceTo22(dayArcana + monthArcana);
  const social = reduceTo22(monthArcana + yearArcana);
  const spiritual = reduceTo22(dayArcana + yearArcana);
  return { day: dayArcana, month: monthArcana, year: yearArcana, center, blockage, karmicTail, personal, social, spiritual };
}

const ASPECT_RULES = {
  mars: [4, 7, 8], jupiter: [5, 7, 9], saturn: [3, 7, 10],
  sun: [7], moon: [7], mercury: [7], venus: [7], rahu: [7], ketu: [7],
};

const KARAKA_PLANETS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const CLASSIC_PLANETS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

function enrichHumanDesign(hd) {
  const typeStr = (hd.type?.name || hd.type || "").toString().toLowerCase();
  let strategy, falseSelf, signature;
  if (typeStr.includes("manifesting generator")) { strategy = "Respond, then inform"; falseSelf = "Frustration"; signature = "Satisfaction"; }
  else if (typeStr.includes("manifestor")) { strategy = "Inform"; falseSelf = "Anger"; signature = "Peace"; }
  else if (typeStr.includes("generator")) { strategy = "Wait to respond"; falseSelf = "Frustration"; signature = "Satisfaction"; }
  else if (typeStr.includes("projector")) { strategy = "Wait for invitation"; falseSelf = "Bitterness"; signature = "Success"; }
  else if (typeStr.includes("reflector")) { strategy = "Wait a lunar cycle"; falseSelf = "Disappointment"; signature = "Surprise"; }
  return {
    type: hd.type?.name || hd.type,
    profile: hd.profile,
    authority: hd.authority?.name || hd.authority,
    strategy: hd.strategy || strategy,
    falseSelf: hd.notSelf || hd.falseSelf || falseSelf,
    signature: hd.signature || signature,
    definition: hd.definition,
    cross: hd.incarnationCross?.name || hd.cross,
    channels: hd.channels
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
    const hdRaw = calculateHumanDesign(date, decimalHour, timezoneOffset);
    const matrix = calculateMatrix(date);

    const decimalHourFuture = decimalHour + (1 / 60);
    const vedicFuture = calculateVedic(date, decimalHourFuture, timezoneOffset, lat, lon);

    const ascendantSignIndex = vedic.positions?.ascendant?.rashi?.index || 1;

    const retroPlanets: string[] = [];
    const planetsData = Object.keys(vedic.positions || {})
      .filter(key => key !== 'ascendant' && key !== 'midheaven')
      .map(key => {
        const p = vedic.positions[key];
        const pFuture = vedicFuture.positions[key];

        // Раху и Кету ретроградны по природе всегда
        let isRetro = false;
        if (key === 'rahu' || key === 'ketu') isRetro = true;
        else if (pFuture && pFuture.longitude < p.longitude) isRetro = true;

        const planetSignIndex = p.rashi?.index || 1;
        const house = ((planetSignIndex - ascendantSignIndex + 12) % 12) + 1;

        // В список ретроградных — только классические планеты, формат "MARS (Simha)"
        if (isRetro && CLASSIC_PLANETS.includes(key)) {
          retroPlanets.push(`${key.toUpperCase()} (${p.rashi?.name || "?"})`);
        }

        const aspectRules = ASPECT_RULES[key] || [7];
        const aspects = aspectRules.map(offset => {
          const targetHouse = ((house - 1 + (offset - 1)) % 12) + 1;
          return { house: targetHouse, type: `${offset}-й` };
        });

        return {
          name: key.toUpperCase(),
          sign: p.rashi?.name || "Неизвестно",
          degree: p.degree || "0",
          nakshatra: p.nakshatra?.name || "Неизвестно",
          house: house,
          status: isRetro ? "R (ретроградная)" : "прямая",
          aspects: aspects,
        };
      });

    const karakaCandidates = KARAKA_PLANETS
      .map(key => ({ key, degree: vedic.positions?.[key]?.rashi?.degreeInSign || 0 }))
      .sort((a, b) => b.degree - a.degree);
    const atmakaraka = karakaCandidates[0]?.key?.toUpperCase() || null;
    const amatyakaraka = karakaCandidates[1]?.key?.toUpperCase() || null;

    const hd = enrichHumanDesign(hdRaw);

    const result = {
      vedic: {
        ascendant: {
          sign: vedic.positions?.ascendant?.rashi?.name || "Неизвестно",
          degree: vedic.positions?.ascendant?.degree || "0",
          nakshatra: vedic.positions?.ascendant?.nakshatra?.name || "Неизвестно",
          house: 1
        },
        retrograde_planets: retroPlanets.length > 0 ? retroPlanets : ["Нет ретроградных планет"],
        atmakaraka: atmakaraka,
        amatyakaraka: amatyakaraka,
        planets: planetsData,
        yogas: vedic.yogas || []
      },
      humanDesign: hd,
      destinyMatrix: matrix
    };

    res.json({ ok: true, data: result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
