import express from 'express';
import { calculateAstrology, calculateVedic, calculateHumanDesign } from 'natalengine';
import { fromDate } from 'destiny-matrix-core';

const app = express();
app.use(express.json());

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;

    // 1. Парсим время в десятичный формат (14:30 -> 14.5)
    const [hours, minutes] = time.split(':').map(Number);
    const decimalHour = hours + minutes / 60;

    // 2. Ведическая астрология (Джйотиш)
    const vedic = calculateVedic(date, decimalHour, timezone, lat, lng);

    // 3. Дизайн Человека
    const humanDesign = calculateHumanDesign(date, decimalHour, timezone);

    // 4. Матрица Судьбы
    const matrix = fromDate(date);

    // 5. Формируем ответ (оставляем только самое нужное)
    const result = {
      vedic: {
        moonSign: vedic.moonSign,
        positions: vedic.positions,
        houses: vedic.houses,
      },
      humanDesign: {
        type: humanDesign.type,
        profile: humanDesign.profile,
        authority: humanDesign.authority,
        strategy: humanDesign.strategy,
        channels: humanDesign.channels,
      },
      destinyMatrix: {
        arcanaDay: matrix.arcanaDay,
        arcanaMonth: matrix.arcanaMonth,
        arcanaYear: matrix.arcanaYear,
        center: matrix.center,
        blockage: matrix.blockage,
        karmicTail: matrix.karmicTail,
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
