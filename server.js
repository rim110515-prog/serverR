const express = require('express');
const app = express();
app.use(express.json());

const { calculateBirthChart } = require('astrology-insights');
const { calculateChart } = require('hd-chart-engine');
const { fromDate } = require('destiny-matrix-core');

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;

    // 1. Ведическая астрология
    const fullVedic = calculateBirthChart({
      date,
      time,
      latitude: lat,
      longitude: lng,
      timezone,
    });

    // Оставляем только нужное (названия полей проверьте в документации библиотеки)
    const vedic = {
      planets: fullVedic.planets,             // планеты (включая ретроградность, если есть в объекте)
      houses: fullVedic.houses,               // дома
      aspects: fullVedic.aspects,             // аспекты
      yogas: fullVedic.yogas,                 // йоги
      // Если нужны Раху, Кету, Сатурн, Атма-карака и т.д. — они обычно внутри planets
      // Можно вытащить отдельно, если библиотека их возвращает:
      // rahu: fullVedic.planets.find(p => p.name === 'Rahu'),
      // ketu: fullVedic.planets.find(p => p.name === 'Ketu'),
      // saturn: fullVedic.planets.find(p => p.name === 'Saturn'),
      // atmakaraka: fullVedic.atmakaraka,      // если есть
      // amatyakaraka: fullVedic.amatyakaraka,  // если есть
    };

    // 2. Дизайн Человека
    const fullHd = calculateChart({
      date,
      time,
      lat,
      lon: lng,
      tz: timezone,
    });

    const humanDesign = {
      type: fullHd.type,
      profile: fullHd.profile,
      authority: fullHd.authority,
      strategy: fullHd.strategy,
      falseSelf: fullHd.falseSelf,
      signature: fullHd.signature,
      definition: fullHd.definition,
      centers: fullHd.centers,       // открытые/неопределённые центры
      channels: fullHd.channels,     // каналы
      cross: fullHd.cross,           // крест
    };

    // 3. Матрица Судьбы
    const fullMatrix = fromDate(date);

    const destinyMatrix = {
      arcanaDay: fullMatrix.arcanaDay,
      arcanaMonth: fullMatrix.arcanaMonth,
      arcanaYear: fullMatrix.arcanaYear,
      mission: fullMatrix.mission,
      center: fullMatrix.center,
      blockage: fullMatrix.blockage,
      karmicTail: fullMatrix.karmicTail, // три аркана кармического хвоста
      personalPurpose: fullMatrix.personalPurpose,
      socialPurpose: fullMatrix.socialPurpose,
      spiritualPurpose: fullMatrix.spiritualPurpose,
    };

    // Собираем отфильтрованный результат
    const result = {
      vedic,
      humanDesign,
      destinyMatrix,
    };

    res.json({ ok: true, data: result });
  } catch (error) {
    console.error('Calculation error:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
