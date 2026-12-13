import express from 'express';
import { EphemerisEngine, NodeJHora } from '@node-jhora/core';
import { registerNodeBspLoaderFromCore } from '@node-jhora/core/node/register.mjs';
import { computeChart } from 'free-human-design';
import { fromDate } from 'destiny-matrix-core';

// 1. Регистрируем загрузчик эфемерид
await registerNodeBspLoaderFromCore();
console.log('Ephemeris loader registered.');

// 2. ЯВНАЯ ИНИЦИАЛИЗАЦИЯ ДВИЖКА (без этого ошибка de440s.bsp)
const eph = EphemerisEngine.getInstance();
await eph.initialize();
console.log('Ephemeris engine initialized successfully.');

const app = express();
app.use(express.json());

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;
    console.log(`Calculation request: ${date} ${time}, lat=${lat}, lng=${lng}`);

    // 3. Ведическая астрология (используем NodeJHora, движок уже готов)
    const birthDate = new Date(`${date}T${time}:00`);
    const vedicChart = await NodeJHora.calculate(birthDate, {
      latitude: lat,
      longitude: lng,
    });

    // 4. Дизайн Человека
    const hdChart = computeChart({
      birthdate: date,
      birthtime: time,
      timezone: timezone,
      location: { lat, lng },
    });

    // 5. Матрица Судьбы
    const matrixChart = fromDate(date);

    // 6. Формируем ответ
    const result = {
      vedic: {
        planets: vedicChart?.planets || vedicChart,
        houses: vedicChart?.houses,
      },
      humanDesign: {
        type: hdChart?.type,
        profile: hdChart?.profile,
        authority: hdChart?.authority,
        strategy: hdChart?.strategy,
        channels: hdChart?.channels,
        centers: hdChart?.centers,
      },
      destinyMatrix: {
        arcanaDay: matrixChart?.arcanaDay,
        arcanaMonth: matrixChart?.arcanaMonth,
        arcanaYear: matrixChart?.arcanaYear,
        center: matrixChart?.center,
        blockage: matrixChart?.blockage,
        karmicTail: matrixChart?.karmicTail,
      },
    };

    console.log('Calculation finished successfully.');
    res.json({ ok: true, data: result });
  } catch (error) {
    console.error('Calculation error:', error);
    res.status(500).json({ ok: false, error: error.message, stack: error.stack });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
