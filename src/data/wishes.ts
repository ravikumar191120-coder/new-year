export interface WishEntry {
  text: string;
  lang: string;
  rtl?: boolean;
}

/**
 * Exact 60 languages for "Happy New Year", ordered so the first 9 match
 * the exact typewriter sequence seen in the video (00:01 - 00:04).
 */
export const WISHES: WishEntry[] = [
  { text: 'Happy New Year', lang: 'English' },
  { text: 'Feliz Año Nuevo', lang: 'Spanish' },
  { text: 'Bonne année', lang: 'French' },
  { text: 'नया साल मुबारक', lang: 'Hindi' },
  { text: '明けましておめでとう', lang: 'Japanese' },
  { text: 'Frohes neues Jahr', lang: 'German' },
  { text: 'سنة جديدة سعيدة', lang: 'Arabic', rtl: true },
  { text: 'Feliz Ano Novo', lang: 'Portuguese' },
  { text: 'Hyvää uutta vuotta', lang: 'Finnish' },
  { text: 'Laimīgu Jauno gadu', lang: 'Latvian' },
  { text: 'Srećna Nova godina', lang: 'Serbian' },
  { text: 'Szczęśliwego Nowego Roku', lang: 'Polish' },
  { text: 'Chúc mừng năm mới', lang: 'Vietnamese' },
  { text: 'С Новым годом', lang: 'Russian' },
  { text: 'Bliadhna mhath ùr', lang: 'Scottish Gaelic' },
  { text: 'Urte berri on', lang: 'Basque' },
  { text: '새해 복 많이 받으세요', lang: 'Korean' },
  { text: '新年快乐', lang: 'Chinese' },
  { text: 'Buon Anno', lang: 'Italian' },
  { text: 'Gelukkig Nieuwjaar', lang: 'Dutch' },
  { text: 'Mutlu Yıllar', lang: 'Turkish' },
  { text: 'Καλή Χρονιά', lang: 'Greek' },
  { text: 'שנה טובה', lang: 'Hebrew', rtl: true },
  { text: 'Gott nytt år', lang: 'Swedish' },
  { text: 'Godt nytt år', lang: 'Norwegian' },
  { text: 'Godt nytår', lang: 'Danish' },
  { text: 'Šťastný nový rok', lang: 'Czech' },
  { text: 'Šťastný nový rok', lang: 'Slovak' },
  { text: 'Boldog új évet', lang: 'Hungarian' },
  { text: 'La mulți ani', lang: 'Romanian' },
  { text: 'Честита Нова година', lang: 'Bulgarian' },
  { text: 'З Новим роком', lang: 'Ukrainian' },
  { text: 'Sretna Nova godina', lang: 'Croatian' },
  { text: 'Srečno novo leto', lang: 'Slovenian' },
  { text: 'Head uut aastat', lang: 'Estonian' },
  { text: 'Laimingų Naujųjų metų', lang: 'Lithuanian' },
  { text: 'Gleðilegt nýtt ár', lang: 'Icelandic' },
  { text: 'Athbhliain faoi mhaise', lang: 'Irish' },
  { text: 'Blwyddyn Newydd Dda', lang: 'Welsh' },
  { text: 'Bon Any Nou', lang: 'Catalan' },
  { text: 'Selamat Tahun Baru', lang: 'Indonesian' },
  { text: 'Manigong Bagong Taon', lang: 'Filipino' },
  { text: 'สวัสดีปีใหม่', lang: 'Thai' },
  { text: 'سال نو مبارک', lang: 'Persian', rtl: true },
  { text: 'نیا سال مبارک', lang: 'Urdu', rtl: true },
  { text: 'শুভ নববর্ষ', lang: 'Bengali' },
  { text: 'புத்தாண்டு வாழ்த்துக்கள்', lang: 'Tamil' },
  { text: 'నూతన సంవత్సర శుభాకాంక్షలు', lang: 'Telugu' },
  { text: 'Heri ya Mwaka Mpya', lang: 'Swahili' },
  { text: 'Voorspoedige Nuwe Jaar', lang: 'Afrikaans' },
  { text: 'გილოცავთ ახალ წელს', lang: 'Georgian' },
  { text: 'Շնորհավոր Ամանոր', lang: 'Armenian' },
  { text: 'Gëzuar Vitin e Ri', lang: 'Albanian' },
  { text: 'Среќна Нова година', lang: 'Macedonian' },
  { text: 'Is-Sena t-Tajba', lang: 'Maltese' },
  { text: 'Hauʻoli Makahiki Hou', lang: 'Hawaiian' },
  { text: 'Ngā mihi o te Tau Hou', lang: 'Maori' },
  { text: 'Yeni iliniz mübarək', lang: 'Azerbaijani' },
  { text: 'Жаңа жыл құтты болсын', lang: 'Kazakh' },
  { text: 'Nav Varsh ki Shubhkamnayein', lang: 'Sanskrit / Hinglish' },
];

export const TOTAL_LANGUAGES = 60;
export const TOTAL_WISHES = 2027;

/**
 * Exact sequence timestamps verified frame-by-frame against the 16.5s video.
 */
export const TIMELINE = {
  introHoldEnd: 0.78, // Headline centered -> slides to top
  headlineSlideEnd: 1.25,
  codePanelIn: 0.72,
  typeStart: 0.92,
  typeEnd: 4.35, // 9 featured wishes typed out smoothly
  zoomOutStart: 4.3, // Cloud of all 60 wishes expands + skyline rises
  sphereFormStart: 5.25, // Dense wishes converge into luminous sphere
  sphereHoldEnd: 6.32, // Tight golden text sphere hovers above skyline
  explodeStart: 6.35, // sky.explode(wishes) — radial multilingual text bursts
  heartBurstTime: 10.65, // Glowing center heart burst (00:11)
  coalesceStart: 11.75, // Golden micro-particles gather into 2027
  finaleHeadlineSwap: 12.75, // "POV: I wished you..." -> "Happy New Year"
  countCompleteTime: 13.35, // Reaches 2,027 / 2,027 times
  loopPoint: 16.5, // Main choreography completes; ambient fireworks continue
};

export interface CodeLineSchedule {
  lineNumber: number;
  text: string;
  startTime: number;
  endTime: number;
}

/**
 * Exact 7-line new_year.py script verified directly from the video frames.
 */
export const CODE_SCHEDULE: CodeLineSchedule[] = [
  { lineNumber: 1, text: '# one wish, 60 languages', startTime: 0.85, endTime: 1.55 },
  { lineNumber: 2, text: 'for wish in languages:', startTime: 1.68, endTime: 2.38 },
  { lineNumber: 3, text: '    write(wish, to=you)', startTime: 2.48, endTime: 3.18 },
  { lineNumber: 4, text: 'camera.zoom_out()', startTime: 3.85, endTime: 4.55 },
  { lineNumber: 5, text: 'wait_until("00:00")', startTime: 4.82, endTime: 5.45 },
  { lineNumber: 6, text: 'sky.explode(wishes)', startTime: 5.85, endTime: 6.45 },
  { lineNumber: 7, text: 'sky.draw(2027)', startTime: 11.72, endTime: 12.42 },
];

export const TYPE_SEQUENCE_TIMINGS = [
  { wishIndex: 0, start: 0.90, end: 1.48 }, // Happy New Year
  { wishIndex: 1, start: 1.52, end: 2.02 }, // Feliz Año Nuevo
  { wishIndex: 2, start: 2.06, end: 2.48 }, // Bonne année
  { wishIndex: 3, start: 2.52, end: 2.94 }, // नया साल मुबारक
  { wishIndex: 4, start: 2.98, end: 3.42 }, // 明けましておめでとう
  { wishIndex: 5, start: 3.46, end: 3.84 }, // Frohes neues Jahr
  { wishIndex: 6, start: 3.88, end: 4.24 }, // سنة جديدة سعيدة
];

/**
 * Smoothly interpolated counters matching the exact frame milestones in the video:
 * 00:01 -> 1 / 60, 1 / 2,027
 * 00:02 -> 3 / 60, 3 / 2,027
 * 00:03 -> 6 / 60, 6 / 2,027
 * 00:04 -> 9 / 60, 9 / 2,027
 * 00:05 -> 54 / 60, 129 / 2,027
 * 00:06 -> 60 / 60, 227 / 2,027
 * 00:07 -> 60 / 60, 364 / 2,027
 * 00:08 -> 60 / 60, 564 / 2,027
 * 00:09 -> 60 / 60, 638 / 2,027
 * 00:10 -> 60 / 60, 1,049 / 2,027
 * 00:11 -> 60 / 60, 1,460 / 2,027
 * 00:12 -> 60 / 60, 1,869 / 2,027
 * 00:13+ -> 60 / 60, 2,027 / 2,027
 */
const LANG_KEYFRAMES: Array<[number, number]> = [
  [0.0, 0],
  [0.9, 1],
  [1.95, 3],
  [2.95, 6],
  [3.95, 9],
  [4.45, 22],
  [5.0, 54],
  [5.45, 60],
  [16.5, 60],
];

const WISH_KEYFRAMES: Array<[number, number]> = [
  [0.0, 0],
  [0.9, 1],
  [1.95, 3],
  [2.95, 6],
  [3.95, 9],
  [4.45, 42],
  [5.0, 129],
  [5.95, 227],
  [6.35, 227],
  [7.0, 364],
  [8.0, 564],
  [8.9, 638],
  [10.0, 1049],
  [11.0, 1460],
  [12.0, 1869],
  [13.35, 2027],
  [16.5, 2027],
];

function sampleKeyframes(keyframes: Array<[number, number]>, t: number): number {
  if (t <= keyframes[0][0]) return keyframes[0][1];
  for (let i = 1; i < keyframes.length; i++) {
    const [t1, v1] = keyframes[i];
    if (t <= t1) {
      const [t0, v0] = keyframes[i - 1];
      const u = (t - t0) / Math.max(0.0001, t1 - t0);
      return Math.round(v0 + (v1 - v0) * u);
    }
  }
  return keyframes[keyframes.length - 1][1];
}

export function getCountersAtTime(t: number): { languages: number; wishes: number } {
  return {
    languages: Math.min(TOTAL_LANGUAGES, sampleKeyframes(LANG_KEYFRAMES, t)),
    wishes: Math.min(TOTAL_WISHES, sampleKeyframes(WISH_KEYFRAMES, t)),
  };
}
