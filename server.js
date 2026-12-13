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

    // 2. Получаем смещение часового пояса в часах (например, для Москвы это +3)
    //    Внимание: это упрощение. Для точного расчета нужен корректный UTC offset.
    //    В будущем его можно получать на фронтенде или через библиотеку.
    const tzOffset = 3; // Временно фиксируем для Москвы. Позже заменим на динамический расчет.

    // 3. Ведическая астрология (Джйотиш)
    //    Сигнатура: (date, decimalHour, tzOffset, lat, lng)
    const vedic = calculateVedic(date, decimalHour, tzOffset, lat, lng);

    // 4. Дизайн Человека
    const humanDesign = calculateHumanDesign(date, decimalHour, tzOffset, lat, lng);

    // 5. Матрица Судьбы
    const matrix = fromDate(date);

    // 6. Формируем ответ (оставляем только самое нужное)
    const result = {
      vedic: {
        moonSign: vedic.moonSign,
        positions: vedic.positions,
        houses: vedic.houses,
      },
      humanDesign: {
        type: humanDesign.type.name,
        profile: humanDesign.profile,
        authority: humanDesign.authority.name,
        strategy: humanDesign.strategy,
        channels: humanDesign.channels,
      },
      destinyMatrix: {
        arcanaDay: matrix.points?.day,
        arcanaMonth: matrix.points?.month,
        arcanaYear: matrix.points?.year,
        center: matrix.points?.center,
        blockage: matrix.points?.blockage,
        karmicTail: matrix.points?.karmicTail,
      },
    };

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
