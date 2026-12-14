import { SAMPLE_RATE } from '../audio/imageSynth.js';

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/**
 * 30 Iconic National Anthems with authentic melody & bass progressions ([midiNote, beats]).
 * 0 = rest. Every anthem is synthesized 100% from mathematical harmonic equations (Fourier brass,
 * bass harmonics, chord pads, ceremonial snare, and tuned timpani chirp).
 */
export const NATIONAL_ANTHEMS = [
  {
    iso: 'MAR',
    country: 'Morocco',
    flag: '🇲🇦',
    title: 'Hymne Chérifien',
    bpm: 112,
    keyName: 'G major',
    rootMidi: 55,
    // Iconic opening fanfare & main march of Hymne Chérifien
    melody: [
      [62, 0.5], [67, 1.0], [67, 0.5], [71, 1.0], [74, 1.0],
      [74, 0.75], [72, 0.25], [71, 1.0], [69, 1.5], [67, 0.5],
      [69, 1.0], [71, 0.5], [72, 0.5], [74, 1.0], [71, 1.0],
      [69, 1.5], [67, 0.5], [67, 2.0],
      [74, 1.0], [74, 0.5], [76, 0.5], [74, 1.0], [72, 1.0],
      [71, 1.0], [72, 0.5], [74, 0.5], [71, 1.5], [67, 0.5],
      [69, 1.0], [71, 1.0], [72, 0.75], [71, 0.25], [69, 1.0],
      [67, 2.0], [74, 1.0], [67, 1.0],
    ],
    bass: [43, 43, 47, 43, 48, 50, 43, 43, 50, 48, 47, 43, 45, 50, 43, 43],
  },
  {
    iso: 'FRA',
    country: 'France',
    flag: '🇫🇷',
    title: 'La Marseillaise',
    bpm: 116,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [62, 0.5], [62, 0.75], [62, 0.25], [67, 1.0], [67, 1.0], [69, 1.0], [69, 1.0],
      [74, 1.5], [71, 0.5], [67, 0.75], [67, 0.25], [71, 0.75], [67, 0.25], [64, 1.0], [72, 2.0],
      [69, 0.75], [66, 0.25], [67, 2.0], [0, 1.0],
      [67, 0.75], [69, 0.25], [71, 1.0], [71, 1.0], [71, 1.0], [72, 0.75], [71, 0.25],
      [71, 1.0], [69, 2.0], [0, 1.0],
      [69, 0.75], [71, 0.25], [72, 1.0], [72, 1.0], [72, 1.0], [74, 0.75], [72, 0.25],
      [71, 2.0], [74, 1.0], [74, 1.0], [71, 0.75], [67, 0.25], [69, 2.0], [67, 2.0],
    ],
    bass: [43, 43, 45, 50, 43, 48, 50, 43, 43, 47, 45, 45, 48, 48, 43, 50, 43],
  },
  {
    iso: 'USA',
    country: 'USA',
    flag: '🇺🇸',
    title: 'The Star-Spangled Banner',
    bpm: 100,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [65, 0.75], [62, 0.25], [58, 1.0], [62, 1.0], [65, 1.0], [70, 2.0],
      [74, 0.75], [72, 0.25], [70, 1.0], [62, 1.0], [64, 1.0], [65, 2.0],
      [65, 0.5], [65, 0.5], [74, 1.5], [72, 0.5], [70, 1.0], [69, 2.0],
      [67, 0.5], [69, 0.5], [70, 1.0], [70, 1.0], [65, 1.0], [62, 1.0], [58, 1.0],
      [74, 0.5], [74, 0.5], [74, 1.0], [75, 1.0], [77, 1.0], [77, 2.0],
      [75, 0.5], [74, 0.5], [72, 1.0], [74, 1.0], [75, 1.0], [75, 2.0],
      [75, 1.0], [74, 1.5], [72, 0.5], [70, 1.0], [69, 2.0], [70, 2.0],
    ],
    bass: [46, 46, 46, 50, 53, 53, 46, 48, 53, 46, 46, 51, 53, 46, 53, 46],
  },
  {
    iso: 'GBR',
    country: 'United Kingdom',
    flag: '🇬🇧',
    title: 'God Save the King',
    bpm: 96,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [67, 1.0], [67, 1.0], [69, 1.0], [66, 1.5], [67, 0.5], [69, 1.0],
      [71, 1.0], [71, 1.0], [72, 1.0], [71, 1.5], [69, 0.5], [67, 1.0],
      [69, 1.0], [67, 1.0], [66, 1.0], [67, 3.0],
      [74, 1.0], [74, 1.0], [74, 1.0], [74, 1.5], [72, 0.5], [71, 1.0],
      [72, 1.0], [72, 1.0], [72, 1.0], [72, 1.5], [71, 0.5], [69, 1.0],
      [71, 1.0], [72, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [71, 1.5], [72, 0.5], [74, 1.0],
      [72, 0.5], [71, 0.5], [69, 1.0], [67, 3.0],
    ],
    bass: [43, 45, 50, 43, 47, 48, 50, 43, 43, 50, 48, 43, 48, 50, 43],
  },
  {
    iso: 'DEU',
    country: 'Germany',
    flag: '🇩🇪',
    title: 'Deutschlandlied',
    bpm: 104,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [67, 1.5], [69, 0.5], [71, 1.0], [69, 1.0], [72, 1.0], [71, 1.0], [69, 0.5], [66, 0.5], [67, 1.0],
      [76, 1.0], [74, 1.0], [72, 1.0], [71, 1.0], [69, 1.0], [71, 0.5], [67, 0.5], [74, 2.0],
      [69, 1.0], [71, 1.0], [69, 0.5], [66, 0.5], [62, 1.0], [72, 1.0], [71, 1.0], [69, 0.5], [66, 0.5], [62, 1.0],
      [74, 1.0], [72, 1.0], [71, 1.5], [71, 0.5], [69, 1.0], [69, 1.0], [67, 2.0],
    ],
    bass: [43, 50, 48, 50, 43, 48, 47, 50, 45, 50, 48, 50, 43, 48, 50, 43],
  },
  {
    iso: 'ITA',
    country: 'Italy',
    flag: '🇮🇹',
    title: "Fratelli d'Italia",
    bpm: 124,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [65, 0.5], [65, 0.75], [67, 0.25], [65, 1.0], [70, 1.0], [70, 0.75], [72, 0.25], [70, 1.0],
      [74, 1.5], [72, 0.5], [70, 0.5], [69, 0.5], [67, 1.0], [65, 1.5], [65, 0.5],
      [70, 1.0], [70, 0.75], [72, 0.25], [74, 1.0], [74, 0.75], [75, 0.25], [77, 1.0], [74, 1.0],
      [72, 1.0], [70, 0.5], [69, 0.5], [70, 2.0], [74, 1.0], [70, 1.0],
    ],
    bass: [46, 46, 53, 46, 51, 46, 53, 46, 46, 50, 53, 46, 53, 46],
  },
  {
    iso: 'ESP',
    country: 'Spain',
    flag: '🇪🇸',
    title: 'Marcha Real',
    bpm: 108,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [65, 1.0], [70, 1.0], [74, 1.0], [70, 1.0], [72, 1.5], [70, 0.5], [69, 1.0], [65, 1.0],
      [67, 1.0], [69, 1.0], [70, 1.0], [72, 1.0], [74, 2.0], [72, 2.0],
      [77, 1.0], [75, 1.0], [74, 1.0], [72, 1.0], [74, 1.5], [72, 0.5], [70, 1.0], [69, 1.0],
      [70, 1.0], [72, 1.0], [74, 1.0], [72, 1.0], [70, 2.0], [70, 2.0],
    ],
    bass: [46, 46, 53, 53, 51, 53, 46, 53, 46, 51, 46, 53, 46, 46],
  },
  {
    iso: 'BRA',
    country: 'Brazil',
    flag: '🇧🇷',
    title: 'Hino Nacional Brasileiro',
    bpm: 120,
    keyName: 'F major',
    rootMidi: 53,
    melody: [
      [60, 0.5], [65, 0.5], [64, 0.5], [65, 0.5], [67, 0.5], [69, 0.5], [67, 0.5], [69, 0.5],
      [70, 1.5], [67, 0.5], [65, 1.0], [64, 1.0], [60, 0.5], [67, 0.5], [66, 0.5], [67, 0.5],
      [69, 0.5], [70, 0.5], [69, 0.5], [70, 0.5], [72, 1.5], [69, 0.5], [67, 1.0], [65, 1.0],
      [72, 1.0], [74, 0.5], [72, 0.5], [70, 1.0], [69, 1.0], [67, 1.0], [69, 0.5], [67, 0.5], [65, 2.0],
    ],
    bass: [41, 41, 46, 48, 48, 41, 41, 46, 48, 41, 46, 48, 41, 41],
  },
  {
    iso: 'ARG',
    country: 'Argentina',
    flag: '🇦🇷',
    title: 'Himno Nacional Argentino',
    bpm: 112,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [65, 1.0], [70, 1.5], [72, 0.5], [74, 1.0], [74, 1.0], [75, 1.5], [74, 0.5], [72, 2.0],
      [72, 1.0], [74, 1.0], [75, 1.0], [77, 1.0], [74, 1.5], [72, 0.5], [70, 2.0],
      [77, 1.5], [75, 0.5], [74, 1.0], [72, 1.0], [74, 1.5], [72, 0.5], [70, 1.0], [69, 1.0],
      [70, 1.0], [72, 1.0], [74, 1.0], [70, 1.0], [70, 2.0],
    ],
    bass: [46, 46, 51, 53, 53, 51, 46, 46, 51, 53, 46, 53, 46],
  },
  {
    iso: 'PRT',
    country: 'Portugal',
    flag: '🇵🇹',
    title: 'A Portuguesa',
    bpm: 118,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [62, 0.5], [67, 1.0], [67, 0.5], [69, 0.5], [71, 1.0], [74, 1.0], [72, 1.0], [71, 1.0], [69, 1.5], [67, 0.5],
      [71, 1.0], [72, 1.0], [74, 1.5], [72, 0.5], [71, 1.0], [69, 1.0], [67, 2.0],
      [74, 1.0], [76, 1.0], [74, 1.0], [72, 1.0], [71, 1.0], [72, 1.0], [74, 2.0],
      [72, 1.0], [71, 1.0], [69, 1.0], [67, 2.0],
    ],
    bass: [43, 43, 47, 48, 50, 43, 48, 50, 43, 43, 48, 47, 50, 43],
  },
  {
    iso: 'JPN',
    country: 'Japan',
    flag: '🇯🇵',
    title: 'Kimigayo',
    bpm: 76,
    keyName: 'D Dorian',
    rootMidi: 50,
    melody: [
      [62, 1.0], [60, 1.0], [62, 1.0], [64, 1.0], [67, 1.0], [64, 1.0], [62, 2.0],
      [64, 1.0], [67, 1.0], [69, 1.0], [67, 0.5], [69, 0.5], [74, 1.0], [71, 1.0], [69, 1.0], [67, 1.0],
      [64, 1.0], [67, 1.0], [69, 2.0], [74, 1.0], [72, 1.0], [74, 2.0],
      [64, 1.0], [67, 1.0], [69, 1.0], [67, 1.0], [64, 1.5], [67, 0.5], [62, 2.0],
    ],
    bass: [38, 38, 43, 38, 43, 45, 43, 43, 45, 50, 43, 45, 43, 38],
  },
  {
    iso: 'DZA',
    country: 'Algeria',
    flag: '🇩🇿',
    title: 'Kassaman',
    bpm: 118,
    keyName: 'D minor',
    rootMidi: 50,
    melody: [
      [62, 1.0], [62, 0.5], [64, 0.5], [65, 1.0], [69, 1.0], [69, 0.75], [67, 0.25], [65, 1.0], [64, 1.0],
      [62, 1.0], [65, 1.0], [67, 1.0], [69, 1.5], [70, 0.5], [69, 2.0],
      [74, 1.0], [74, 0.5], [72, 0.5], [70, 1.0], [69, 1.0], [67, 1.0], [69, 0.5], [67, 0.5], [65, 1.0], [64, 1.0],
      [62, 1.5], [69, 0.5], [67, 1.0], [65, 0.5], [64, 0.5], [62, 2.0],
    ],
    bass: [38, 38, 41, 45, 43, 45, 38, 46, 45, 38, 46, 43, 45, 38],
  },
  {
    iso: 'TUN',
    country: 'Tunisia',
    flag: '🇹🇳',
    title: 'Humat al-Hima',
    bpm: 116,
    keyName: 'C minor',
    rootMidi: 48,
    melody: [
      [60, 1.0], [63, 1.0], [67, 1.5], [65, 0.5], [63, 1.0], [62, 1.0], [60, 2.0],
      [67, 1.0], [68, 1.0], [70, 1.5], [68, 0.5], [67, 1.0], [65, 1.0], [67, 2.0],
      [72, 1.0], [70, 1.0], [68, 1.0], [67, 1.0], [65, 1.5], [63, 0.5], [62, 2.0],
      [63, 1.0], [65, 1.0], [67, 1.0], [62, 1.0], [60, 2.0],
    ],
    bass: [36, 39, 43, 36, 43, 46, 43, 36, 41, 43, 36, 43, 36],
  },
  {
    iso: 'EGY',
    country: 'Egypt',
    flag: '🇪🇬',
    title: 'Bilady, Bilady, Bilady',
    bpm: 110,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [67, 1.0], [71, 1.0], [74, 1.5], [72, 0.5], [71, 1.0], [69, 1.0], [67, 2.0],
      [69, 1.0], [71, 1.0], [72, 1.5], [71, 0.5], [69, 1.0], [66, 1.0], [67, 2.0],
      [74, 1.0], [74, 0.5], [76, 0.5], [74, 1.0], [72, 1.0], [71, 1.5], [69, 0.5], [67, 2.0],
      [71, 1.0], [72, 1.0], [74, 1.0], [69, 1.0], [67, 2.0],
    ],
    bass: [43, 43, 48, 50, 43, 45, 50, 43, 43, 48, 47, 50, 43],
  },
  {
    iso: 'SAU',
    country: 'Saudi Arabia',
    flag: '🇸🇦',
    title: 'Aash Al-Malik',
    bpm: 114,
    keyName: 'F major',
    rootMidi: 53,
    melody: [
      [65, 1.0], [69, 0.5], [72, 0.5], [77, 1.5], [76, 0.5], [74, 1.0], [72, 1.0], [69, 2.0],
      [70, 1.0], [72, 0.5], [74, 0.5], [72, 1.0], [69, 1.0], [67, 2.0],
      [65, 1.0], [69, 1.0], [72, 1.0], [74, 1.0], [72, 1.5], [70, 0.5], [69, 1.0], [67, 1.0], [65, 2.0],
    ],
    bass: [41, 41, 46, 41, 46, 48, 41, 46, 48, 41],
  },
  {
    iso: 'TUR',
    country: 'Turkey',
    flag: '🇹🇷',
    title: 'İstiklâl Marşı',
    bpm: 108,
    keyName: 'C minor',
    rootMidi: 48,
    melody: [
      [60, 0.5], [63, 0.5], [67, 1.0], [68, 1.0], [67, 0.5], [65, 0.5], [63, 1.0], [62, 1.0], [60, 2.0],
      [67, 1.0], [72, 1.0], [74, 1.5], [72, 0.5], [70, 1.0], [68, 1.0], [67, 2.0],
      [68, 1.0], [67, 0.5], [65, 0.5], [63, 1.0], [62, 1.0], [63, 1.0], [65, 1.0], [67, 2.0],
      [65, 1.0], [63, 1.0], [62, 1.0], [60, 2.0],
    ],
    bass: [36, 41, 43, 36, 43, 46, 41, 43, 41, 39, 43, 36],
  },
  {
    iso: 'RUS',
    country: 'Russia',
    flag: '🇷🇺',
    title: 'State Anthem of Russia',
    bpm: 84,
    keyName: 'C major',
    rootMidi: 48,
    melody: [
      [67, 0.5], [72, 1.5], [67, 0.5], [69, 0.5], [71, 1.5], [64, 0.5], [64, 0.5], [69, 1.5], [67, 0.5], [65, 0.5], [67, 1.5],
      [60, 0.5], [60, 0.5], [62, 1.5], [62, 0.5], [64, 0.5], [65, 1.5], [65, 0.5], [67, 0.5], [69, 1.0], [71, 1.0], [72, 1.0], [74, 2.0],
      [76, 1.5], [74, 0.5], [72, 1.0], [74, 1.5], [71, 0.5], [67, 1.0], [72, 1.5], [71, 0.5], [69, 1.0], [71, 1.5], [64, 0.5], [64, 1.0],
      [69, 1.0], [67, 1.0], [65, 1.0], [67, 1.0], [72, 2.0],
    ],
    bass: [36, 43, 40, 41, 36, 38, 41, 43, 36, 43, 45, 40, 41, 43, 36],
  },
  {
    iso: 'CHN',
    country: 'China',
    flag: '🇨🇳',
    title: 'March of the Volunteers',
    bpm: 122,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [62, 0.5], [67, 1.0], [67, 0.5], [67, 0.5], [67, 1.0], [64, 0.5], [67, 0.5], [69, 0.5], [71, 1.0], [71, 1.0],
      [74, 1.0], [71, 0.5], [69, 0.5], [67, 1.0], [64, 1.0], [62, 1.0], [67, 1.5], [69, 0.5], [71, 2.0],
      [74, 1.0], [74, 1.0], [76, 1.0], [74, 1.0], [71, 1.0], [69, 1.0], [67, 2.0],
      [67, 0.5], [71, 0.5], [74, 1.0], [74, 1.0], [67, 2.0],
    ],
    bass: [43, 43, 48, 43, 50, 43, 48, 50, 43, 43, 50, 43],
  },
  {
    iso: 'IND',
    country: 'India',
    flag: '🇮🇳',
    title: 'Jana Gana Mana',
    bpm: 100,
    keyName: 'C major',
    rootMidi: 48,
    melody: [
      [60, 0.5], [62, 0.5], [64, 1.0], [64, 1.0], [64, 1.0], [64, 1.0], [64, 1.0], [64, 1.0], [62, 0.5], [64, 0.5], [65, 2.0],
      [64, 1.0], [64, 1.0], [64, 1.0], [62, 1.0], [62, 1.0], [62, 1.0], [59, 0.5], [62, 0.5], [60, 2.0],
      [60, 0.5], [67, 0.5], [67, 1.0], [67, 1.0], [67, 1.0], [67, 1.0], [67, 1.0], [67, 1.0], [65, 0.5], [67, 0.5], [69, 2.0],
      [65, 1.0], [65, 1.0], [64, 1.0], [64, 1.0], [62, 1.0], [62, 1.0], [60, 2.0],
    ],
    bass: [36, 36, 41, 36, 43, 36, 43, 43, 41, 36, 43, 36],
  },
  {
    iso: 'KOR',
    country: 'South Korea',
    flag: '🇰🇷',
    title: 'Aegukga',
    bpm: 92,
    keyName: 'A major',
    rootMidi: 57,
    melody: [
      [64, 1.0], [69, 1.5], [71, 0.5], [73, 1.0], [71, 1.0], [69, 1.0], [64, 1.0], [66, 2.0],
      [69, 1.0], [73, 1.5], [74, 0.5], [76, 1.0], [73, 1.0], [71, 2.0],
      [76, 1.5], [74, 0.5], [73, 1.0], [71, 1.0], [69, 1.5], [66, 0.5], [64, 2.0],
      [69, 1.0], [71, 1.0], [73, 1.0], [71, 1.0], [69, 2.0],
    ],
    bass: [45, 45, 40, 42, 45, 40, 45, 42, 40, 45, 40, 45],
  },
  {
    iso: 'MEX',
    country: 'Mexico',
    flag: '🇲🇽',
    title: 'Himno Nacional Mexicano',
    bpm: 120,
    keyName: 'C major',
    rootMidi: 48,
    melody: [
      [67, 0.5], [67, 0.75], [67, 0.25], [72, 1.5], [71, 0.5], [69, 1.0], [67, 1.0], [64, 2.0],
      [65, 1.0], [67, 1.0], [69, 1.5], [67, 0.5], [65, 1.0], [62, 1.0], [67, 2.0],
      [72, 1.0], [74, 1.0], [76, 1.5], [74, 0.5], [72, 1.0], [71, 1.0], [69, 2.0],
      [71, 1.0], [72, 1.0], [74, 1.0], [67, 1.0], [72, 2.0],
    ],
    bass: [36, 36, 41, 36, 41, 43, 36, 41, 43, 36],
  },
  {
    iso: 'CAN',
    country: 'Canada',
    flag: '🇨🇦',
    title: 'O Canada',
    bpm: 96,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [71, 2.0], [74, 1.5], [74, 0.5], [67, 3.0], [69, 1.0],
      [71, 1.0], [72, 1.0], [74, 1.0], [76, 1.0], [69, 3.0], [0, 1.0],
      [71, 2.0], [73, 1.5], [73, 0.5], [74, 3.0], [76, 1.0],
      [78, 1.0], [78, 1.0], [76, 1.0], [76, 1.0], [74, 3.0],
      [71, 1.0], [74, 1.5], [72, 0.5], [71, 1.0], [69, 1.0], [67, 3.0],
    ],
    bass: [43, 43, 47, 45, 48, 50, 43, 45, 50, 43, 48, 50, 43],
  },
  {
    iso: 'UKR',
    country: 'Ukraine',
    flag: '🇺🇦',
    title: 'Shche ne vmerla Ukrainy',
    bpm: 104,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [70, 1.5], [70, 0.5], [70, 1.0], [69, 0.5], [70, 0.5], [72, 1.0], [74, 1.0], [72, 1.0], [70, 1.0],
      [69, 1.0], [72, 1.0], [70, 1.0], [67, 1.0], [65, 2.0], [65, 2.0],
      [74, 1.5], [74, 0.5], [74, 1.0], [72, 0.5], [74, 0.5], [75, 1.0], [77, 1.0], [75, 1.0], [74, 1.0],
      [72, 1.0], [74, 1.0], [72, 1.0], [69, 1.0], [70, 2.0],
    ],
    bass: [46, 46, 53, 46, 53, 46, 51, 53, 46, 53, 46],
  },
  {
    iso: 'PSE',
    country: 'Palestine',
    flag: '🇵🇸',
    title: "Fida'i",
    bpm: 116,
    keyName: 'D minor',
    rootMidi: 50,
    melody: [
      [62, 1.0], [65, 1.0], [69, 1.5], [67, 0.5], [65, 1.0], [64, 1.0], [62, 2.0],
      [69, 1.0], [70, 1.0], [72, 1.5], [70, 0.5], [69, 1.0], [67, 1.0], [69, 2.0],
      [74, 1.0], [72, 1.0], [70, 1.0], [69, 1.0], [67, 1.5], [65, 0.5], [64, 2.0],
      [65, 1.0], [67, 1.0], [69, 1.0], [64, 1.0], [62, 2.0],
    ],
    bass: [38, 41, 45, 38, 45, 48, 45, 38, 43, 45, 38],
  },
  {
    iso: 'NLD',
    country: 'Netherlands',
    flag: '🇳🇱',
    title: 'Wilhelmus',
    bpm: 102,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [62, 1.0], [67, 1.0], [67, 1.0], [69, 1.0], [71, 1.0], [72, 1.0], [71, 1.0], [69, 1.0], [67, 2.0],
      [69, 1.0], [71, 1.0], [72, 1.0], [71, 1.0], [69, 1.0], [67, 1.0], [66, 2.0],
      [74, 1.0], [74, 1.0], [72, 1.0], [71, 1.0], [69, 1.0], [71, 1.0], [67, 2.0],
    ],
    bass: [43, 43, 48, 50, 43, 48, 50, 43, 50, 48, 43],
  },
  {
    iso: 'SWE',
    country: 'Sweden',
    flag: '🇸🇪',
    title: 'Du gamla, Du fria',
    bpm: 96,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [67, 1.0], [71, 1.5], [69, 0.5], [67, 1.0], [74, 2.0], [72, 1.0], [71, 1.0], [69, 2.0],
      [69, 1.0], [72, 1.5], [71, 0.5], [69, 1.0], [76, 2.0], [74, 1.0], [72, 1.0], [71, 2.0],
      [74, 1.0], [76, 1.0], [74, 1.0], [72, 1.0], [71, 1.5], [69, 0.5], [67, 2.0],
    ],
    bass: [43, 43, 48, 50, 45, 48, 50, 43, 48, 50, 43],
  },
  {
    iso: 'POL',
    country: 'Poland',
    flag: '🇵🇱',
    title: 'Mazurek Dąbrowskiego',
    bpm: 118,
    keyName: 'F major',
    rootMidi: 53,
    melody: [
      [69, 0.75], [70, 0.25], [72, 1.0], [72, 1.0], [72, 0.75], [69, 0.25], [74, 0.5], [72, 0.5], [70, 0.5], [69, 0.5],
      [67, 1.0], [67, 1.0], [72, 1.5], [70, 0.5], [69, 2.0],
      [67, 1.0], [67, 1.0], [70, 1.0], [70, 1.0], [69, 1.0], [72, 1.0], [74, 2.0],
      [72, 1.0], [70, 1.0], [69, 1.0], [67, 1.0], [65, 2.0],
    ],
    bass: [41, 41, 46, 48, 41, 48, 46, 41, 46, 48, 41],
  },
  {
    iso: 'AUS',
    country: 'Australia',
    flag: '🇦🇺',
    title: 'Advance Australia Fair',
    bpm: 110,
    keyName: 'G major',
    rootMidi: 55,
    melody: [
      [62, 1.0], [67, 1.0], [71, 1.0], [74, 1.0], [74, 1.5], [71, 0.5], [69, 1.0], [67, 1.0],
      [69, 1.0], [71, 1.0], [72, 1.0], [71, 1.0], [69, 2.0],
      [74, 1.0], [76, 1.0], [74, 1.0], [71, 1.0], [72, 1.5], [71, 0.5], [69, 1.0], [67, 1.0], [67, 2.0],
    ],
    bass: [43, 43, 47, 48, 50, 43, 48, 50, 43],
  },
  {
    iso: 'BEL',
    country: 'Belgium',
    flag: '🇧🇪',
    title: 'La Brabançonne',
    bpm: 112,
    keyName: 'Bb major',
    rootMidi: 58,
    melody: [
      [65, 0.5], [70, 1.0], [70, 0.5], [72, 0.5], [74, 1.0], [75, 1.0], [74, 1.0], [72, 1.0], [70, 2.0],
      [72, 1.0], [74, 1.0], [75, 1.5], [74, 0.5], [72, 2.0],
      [77, 1.0], [75, 1.0], [74, 1.0], [72, 1.0], [70, 2.0],
    ],
    bass: [46, 46, 51, 53, 46, 51, 53, 46],
  },
  {
    iso: 'CHE',
    country: 'Switzerland',
    flag: '🇨🇭',
    title: 'Swiss Psalm',
    bpm: 88,
    keyName: 'F major',
    rootMidi: 53,
    melody: [
      [65, 1.5], [69, 0.5], [72, 1.0], [70, 1.0], [69, 1.0], [67, 1.0], [65, 2.0],
      [72, 1.5], [74, 0.5], [72, 1.0], [70, 1.0], [69, 2.0],
      [74, 1.0], [72, 1.0], [70, 1.0], [69, 1.0], [67, 1.0], [65, 2.0],
    ],
    bass: [41, 41, 46, 48, 41, 46, 41, 46, 48, 41],
  },
];

/**
 * Deterministic procedural mathematical national hymn generator for ANY of the ~200 world
 * countries not in the curated 30 list (seeded by ISO code so each country has its own anthem!).
 */
export function getAnthemForCountry(iso, countryName = '', flag = '🌍') {
  const code = (iso || 'MAR').toUpperCase();
  const found = NATIONAL_ANTHEMS.find((a) => a.iso === code);
  if (found) return found;

  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) {
    seed ^= code.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const keys = [
    { name: 'C major', root: 48, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] },
    { name: 'G major', root: 55, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] },
    { name: 'F major', root: 53, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] },
    { name: 'Bb major', root: 58, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] },
    { name: 'D minor', root: 50, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15] },
  ];
  const k = keys[Math.floor(next() * keys.length)];
  const bpm = 96 + Math.floor(next() * 26);

  // Ceremonial anthem contour: fanfare motif -> rising arch -> triumphant cadence
  const melody = [];
  const baseDegs = [0, 2, 4, 7, 6, 5, 4, 2, 4, 5, 7, 8, 7, 5, 4, 0];
  for (let i = 0; i < 24; i++) {
    const d = baseDegs[i % baseDegs.length];
    const jitter = i % 4 === 0 ? 0 : Math.floor(next() * 3) - 1;
    const deg = Math.max(0, Math.min(k.scale.length - 1, d + jitter));
    const beats = i % 8 === 7 ? 2.0 : next() < 0.3 ? 0.5 : 1.0;
    melody.push([k.root + 12 + k.scale[deg], beats]);
  }
  const bassDegs = [0, 0, 3, 4, 0, 3, 4, 0, 5, 3, 4, 0];
  const bass = bassDegs.map((d) => k.root - 12 + k.scale[d]);

  return {
    iso: code,
    country: countryName || code,
    flag,
    title: `National Hymn of ${countryName || code}`,
    bpm,
    keyName: k.name,
    rootMidi: k.root,
    melody,
    bass,
  };
}

/**
 * Pure Mathematical Ceremonial Anthem Synthesizer:
 * Synthesizes the country's national hymn strictly from mathematical Fourier series
 * (brass harmonics, cello/tuba bass, choir triad pads, marching snare, and tuned timpani chirps)
 * structured across the y = [country] arrangement sections (Intro -> Build -> Drop 1 -> Bridge -> Finale).
 */
export function synthesizeAnthemMathAudio(anthem, duration = 48, sampleRate = SAMPLE_RATE) {
  const dur = Math.max(12, Math.min(600, Number(duration) || 48));
  const total = Math.ceil(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const twoPi = Math.PI * 2;
  const beatSec = 60 / (anthem.bpm || 110);

  // 1. Render Fourier Brass Lead Melody (y2) + Harmony Triad (y3) looping across the full duration
  let curBeat = 0;
  let noteIdx = 0;
  const totalBeats = dur / beatSec;

  while (curBeat < totalBeats) {
    const [midi, lenBeats] = anthem.melody[noteIdx % anthem.melody.length];
    const t0 = curBeat * beatSec;
    const noteDur = lenBeats * beatSec;
    const i0 = Math.floor(t0 * sampleRate);
    const nSamp = Math.min(total - i0, Math.floor(noteDur * sampleRate));
    const phraseIdx = Math.floor(curBeat / 8);
    const inIntro = phraseIdx === 0;
    const inBuild = phraseIdx === 1;
    const inWarp = phraseIdx % 12 === 6 || phraseIdx % 12 === 7;
    const octShift = (phraseIdx % 12 === 4 || phraseIdx % 12 === 10) ? 12 : 0;

    if (midi > 0 && !inIntro && !inBuild) {
      const fLead = midiHz(midi + (octShift ? 12 : 0));
      const fHarm = midiHz(midi - 5 + (octShift ? 12 : 0)); // Ceremonial 4th/5th harmony
      const ampLead = inWarp ? 0.24 : 0.28;
      let phLead = 0;
      for (let i = 0; i < nSamp; i++) {
        const lt = i / sampleRate;
        const rel = lt / Math.max(0.05, noteDur);
        const attack = Math.min(1, lt / 0.022);
        const release = rel > 0.82 ? Math.max(0, (1 - rel) / 0.18) : 1;
        const env = attack * release * (0.85 + 0.15 * Math.exp(-lt * 3.0));
        const vib = 1 + 0.0035 * Math.sin(twoPi * 5.4 * lt);
        phLead += (twoPi * fLead * vib) / sampleRate;
        const ph = phLead;
        // Pure mathematical Fourier brass series (fundamental + 5 harmonics)
        const brass =
          Math.sin(ph) * 0.52 +
          Math.sin(ph * 2) * 0.26 +
          Math.sin(ph * 3) * 0.13 +
          Math.sin(ph * 4) * 0.06 +
          Math.sin(ph * 5) * 0.03;
        const harm = (Math.sin(twoPi * fHarm * lt) * 0.65 + Math.sin(twoPi * fHarm * 2 * lt) * 0.35) * 0.34;
        left[i0 + i] += (brass * 0.94 + harm * 1.06) * env * ampLead;
        right[i0 + i] += (brass * 1.06 + harm * 0.94) * env * ampLead;
      }
    }

    curBeat += lenBeats;
    noteIdx++;
  }

  // 2. Render Bass / Tuba (y1), Orchestral Timpani (kick), and Ceremonial Snare/Cymbals (y4)
  const bassNotes = anthem.bass || [anthem.rootMidi - 12];
  const rootHz = midiHz((anthem.rootMidi || 55) - 12);
  const intBeats = Math.ceil(totalBeats);

  for (let b = 0; b < intBeats; b++) {
    const tBeat = b * beatSec;
    const i0 = Math.floor(tBeat * sampleRate);
    const phraseIdx = Math.floor(b / 8);
    const inIntro = phraseIdx === 0;
    const inBuild = phraseIdx === 1;
    const inWarp = phraseIdx % 12 === 6 || phraseIdx % 12 === 7;
    const inDrop = !inIntro && !inBuild && !inWarp;

    // y1: Bass / Tuba Fourier wave (plays on EVERY beat, solo in Intro)
    const bMidi = bassNotes[Math.floor(b / 2) % bassNotes.length];
    const bHz = midiHz(bMidi);
    const bLen = Math.floor(beatSec * 0.92 * sampleRate);
    const bAmp = inIntro ? 0.36 : 0.30;
    for (let i = 0; i < bLen && i0 + i < total; i++) {
      const lt = i / sampleRate;
      const env = Math.min(1, lt / 0.014) * Math.exp(-lt * 2.8);
      const ph = twoPi * bHz * lt;
      const tuba =
        Math.sin(ph) * 0.62 +
        Math.sin(ph * 2) * 0.24 +
        Math.sin(ph * 3) * 0.10 +
        Math.sin(ph * 4) * 0.04;
      left[i0 + i] += tuba * env * bAmp;
      right[i0 + i] += tuba * env * bAmp;
    }

    // kick: Tuned Ceremonial Timpani Chirp on strong beats during Drops
    if (inDrop && b % 2 === 0) {
      const kLen = Math.floor(beatSec * 0.85 * sampleRate);
      for (let i = 0; i < kLen && i0 + i < total; i++) {
        const lt = i / sampleRate;
        const freq = Math.max(46, rootHz) + 75 * Math.exp(-lt * 22);
        const env = Math.exp(-lt * 6.5);
        const k = Math.tanh(Math.sin(twoPi * freq * lt) * 1.9) * env * 0.42;
        left[i0 + i] += k;
        right[i0 + i] += k;
      }
    }

    // y5/y4: Marching snare roll (accelerating in Build, crisp march in Drops)
    if (inBuild || (inDrop && b % 2 === 1)) {
      const hits = inBuild ? (b % 8 >= 4 ? 4 : 2) : 2;
      for (let h = 0; h < hits; h++) {
        const hi0 = i0 + Math.floor((h / hits) * beatSec * sampleRate);
        const sLen = Math.floor(0.065 * sampleRate);
        let seed = (b * 8831 + h * 419 + 13) >>> 0;
        for (let i = 0; i < sLen && hi0 + i < total; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = (seed / 4294967296) * 2 - 1;
          const env = Math.exp(-(i / sampleRate) * 38) * (inBuild ? 0.18 : 0.13);
          left[hi0 + i] += n * env;
          right[hi0 + i] += n * env;
        }
      }
    }
  }

  // Soft studio master limiter
  let peak = 0.001;
  for (let i = 0; i < total; i++) {
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const gain = Math.min(2.2, 0.92 / peak);
  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * gain);
    right[i] = Math.tanh(right[i] * gain);
  }

  return { left, right, sampleRate, duration: dur };
}
