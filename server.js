import express from 'express';
import { NodeJHora } from '@node-jhora/core';
import { computeChart } from 'free-human-design';
import { fromDate } from 'destiny-matrix-core';

const app = express();
app.use(express.json());

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;

    // 1. Ведическая астрология (@node-jhora/core)
    // Библиотека требует инициализации, но в новых версиях это может быть автоматически
    const birthDate = new Date(`${date}T${time}:00`);
    const vedicChart = await NodeJHora.calculate(birthDate, { latitude: lat, longitude: lng });

    // 2. Дизайн Человека (free-human-design)
    const hdChart = computeChart({
      birthdate: date,
      birthtime: time,
      timezone: timezone,
      location: { lat, lng },
    });

    // 3. Матрица Судьбы (destiny-matrix-core)
    const matrixChart = fromDate(date);

    // Фильтруем данные, оставляя только необходимое
    const result = {
      vedic: {
        planets: vedicChart.planets,
        houses: vedicChart.houses,
        // Добавьте другие нужные поля, если они есть в vedicChart
      },
      humanDesign: {
        type: hdChart.type,
        profile: hdChart.profile,
        authority: hdChart.authority,
        strategy: hdChart.strategy,
        channels: hdChart.channels,
        centers: hdChart.centers,
      },
      destinyMatrix: {
        arcanaDay: matrixChart.arcanaDay,
        arcanaMonth: matrixChart.arcanaMonth,
        arcanaYear: matrixChart.arcanaYear,
        center: matrixChart.center,
        blockage: matrixChart.blockage,
        karmicTail: matrixChart.karmicTail,
        // Добавьте другие нужные поля
      },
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
