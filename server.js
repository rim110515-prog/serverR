import express from 'express';
import { NodeJHora } from '@node-jhora/core';
import { registerNodeBspLoaderFromCore } from '@node-jhora/core/node/register.mjs';
import { computeChart } from 'free-human-design';
import { fromDate } from 'destiny-matrix-core';

// 1. Инициализация загрузчика эфемерид для Node.js
try {
  registerNodeBspLoaderFromCore();
  console.log('Ephemeris loader registered successfully.');
} catch (e) {
  console.error('Failed to register ephemeris loader:', e);
}

const app = express();
app.use(express.json());

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;

    console.log(`Starting calculation for ${date} ${time}...`);

    // 2. Ведическая астрология (@node-jhora/core)
    const birthDate = new Date(`${date}T${time}:00`);
    const vedicChart = await NodeJHora.calculate(birthDate, { 
      latitude: lat, 
      longitude: lng 
    });

    // 3. Дизайн Человека (free-human-design)
    const hdChart = computeChart({
      birthdate: date,
      birthtime: time,
      timezone: timezone,
      location: { lat, lng },
    });

    // 4. Матрица Судьбы (destiny-matrix-core)
    const matrixChart = fromDate(date);

    // 5. Формируем ответ (пытаемся достать нужные поля)
    const result = {
      vedic: {
        planets: vedicChart?.planets || vedicChart?.grahas || vedicChart,
        houses: vedicChart?.houses || vedicChart?.bhavas,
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

    console.log('Calculation successful!');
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
