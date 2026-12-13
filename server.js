const express = require('express');
const app = express();
app.use(express.json());

// Библиотеки для расчетов
const { calculateBirthChart } = require('astrology-insights');
const { calculateChart } = require('hd-chart-engine');
const { fromDate } = require('destiny-matrix-core');

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;

    // 1. Ведическая астрология (используем astrology-insights)
    const vedicChart = calculateBirthChart({
      date,
      time,
      latitude: lat,
      longitude: lng,
      timezone,
    });

    // 2. Дизайн Человека (используем hd-chart-engine)
    const hdChart = calculateChart({
      date,
      time,
      lat,
      lon: lng,
      tz: timezone,
    });

    // 3. Матрица Судьбы (используем destiny-matrix-core)
    const matrixChart = fromDate(date);

    // Собираем все в один JSON
    const result = {
      vedic: vedicChart,
      humanDesign: hdChart,
      destinyMatrix: matrixChart,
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
