import express from 'express';
import { calculateVedic, calculateHumanDesign } from 'natalengine';
import { fromDate } from 'destiny-matrix-core';

const app = express();
app.use(express.json());

app.post('/calculate', async (req, res) => {
  try {
    const { date, time, lat, lng, timezone } = req.body;
    const [hours, minutes] = time.split(':').map(Number);
    const decimalHour = hours + minutes / 60;
    const tzOffset = 3; // Упрощение для Москвы

    const vedic = calculateVedic(date, decimalHour, tzOffset, lat, lng);
    const hd = calculateHumanDesign(date, decimalHour, tzOffset, lat, lng);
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
        falseSelf: hd.falseSelf,
        signature: hd.signature,
        definition: hd.definition,
        cross: hd.cross,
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
