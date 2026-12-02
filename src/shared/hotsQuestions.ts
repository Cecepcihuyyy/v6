/**
 * HOTS (Higher Order Thinking Skills) question bank for the class exam: each item presents a short
 * historical case about the Abbasid era and asks the student to analyse / evaluate / infer.
 * Shared by the client (display) and the server (grading).
 */
import type { QuizQuestion } from '../types/game';

export interface HotsQuestion extends QuizQuestion {
  /** The case / source text analysed by the student. */
  caseText: string;
  /** Cognitive level label (Bloom). */
  level: 'C4 Menganalisis' | 'C5 Mengevaluasi' | 'C6 Mencipta';
}

export const HOTS_QUESTIONS: HotsQuestion[] = [
  {
    id: 'hots_1', chapter: 0, difficulty: 'analisis', level: 'C4 Menganalisis',
    topic: 'Pemindahan ibu kota ke Baghdad',
    caseText:
      'Tahun 762 M, Khalifah al-Mansur memindahkan pusat pemerintahan dari Kufah/Hasyimiyah ke Baghdad, kota bundar di tepi Sungai Tigris, dekat jalur sungai dan jalur darat perdagangan.',
    question: 'Faktor manakah yang PALING menjelaskan mengapa lokasi Baghdad dipilih sebagai ibu kota?',
    options: [
      'Letaknya jauh dari sungai sehingga aman dari banjir',
      'Letaknya strategis untuk pertahanan, pertanian, dan perdagangan, serta jauh dari basis pendukung Umayyah',
      'Penduduknya sudah sangat padat sebelum kota dibangun',
      'Berada tepat di tengah Jazirah Arab',
    ],
    correctIndex: 1,
    explanation: 'Baghdad dekat Tigris–Efrat (air, pertanian, transportasi), berada di persimpangan jalur dagang, dan jauh dari basis Umayyah di Syam.',
  },
  {
    id: 'hots_2', chapter: 0, difficulty: 'analisis', level: 'C4 Menganalisis',
    topic: 'Gerakan penerjemahan',
    caseText:
      'Di Baitul Hikmah, karya Yunani, Persia, dan India diterjemahkan ke bahasa Arab. Para penerjemah dibayar mahal, dan kertas mulai diproduksi massal di Baghdad.',
    question: 'Kesimpulan yang paling tepat tentang hubungan faktor-faktor tersebut adalah...',
    options: [
      'Penerjemahan tumbuh karena dukungan dana negara dan teknologi kertas yang menurunkan biaya penyalinan',
      'Penerjemahan hanya terjadi karena paksaan militer terhadap bangsa taklukan',
      'Kertas tidak berpengaruh sebab semua naskah tetap ditulis di kulit',
      'Penerjemahan dilakukan agar bahasa Arab digantikan bahasa Yunani',
    ],
    correctIndex: 0,
    explanation: 'Patronase khalifah + kertas murah mempercepat produksi dan penyebaran ilmu.',
  },
  {
    id: 'hots_3', chapter: 0, difficulty: 'analisis', level: 'C5 Mengevaluasi',
    topic: 'Dampak ilmu pengetahuan',
    caseText:
      'Al-Khawarizmi menulis tentang penyelesaian persamaan (al-jabr) dan memperkenalkan sistem angka Hindu-Arab yang mengenal angka nol. Pedagang Baghdad memakainya untuk menghitung zakat, warisan, dan pembukuan dagang.',
    question: 'Penilaian paling tepat atas kontribusi tersebut bagi masyarakat saat itu adalah...',
    options: [
      'Hanya bermanfaat bagi kalangan istana, tidak bagi pedagang',
      'Menyederhanakan perhitungan praktis (dagang, warisan, pajak) sekaligus meletakkan dasar aljabar modern',
      'Tidak berarti karena angka Romawi sudah lebih efisien',
      'Hanya penting untuk astronomi, bukan kehidupan sehari-hari',
    ],
    correctIndex: 1,
    explanation: 'Notasi posisi dan aljabar memberi manfaat praktis dan teoretis sekaligus.',
  },
  {
    id: 'hots_4', chapter: 0, difficulty: 'analisis', level: 'C4 Menganalisis',
    topic: 'Pusat perdagangan dunia',
    caseText:
      'Pasar-pasar Baghdad menjual sutra dari Tiongkok, rempah dari India, kulit dari Asia Tengah, dan gading dari Afrika. Pedagang menggunakan cek (sakk) agar tidak membawa uang tunai dalam perjalanan jauh.',
    question: 'Penggunaan cek (sakk) paling menunjukkan bahwa...',
    options: [
      'Perdagangan Abbasiyah masih sebatas barter lokal',
      'Perekonomian sudah maju, jaringan dagang luas, dan dibutuhkan sistem keuangan yang aman dan efisien',
      'Pemerintah melarang penggunaan koin emas',
      'Pedagang tidak lagi melakukan perjalanan jauh',
    ],
    correctIndex: 1,
    explanation: 'Instrumen kredit lahir dari kebutuhan jaringan dagang jarak jauh yang aman.',
  },
  {
    id: 'hots_5', chapter: 0, difficulty: 'analisis', level: 'C5 Mengevaluasi',
    topic: 'Kebijakan inklusif',
    caseText:
      'Pada masa Abbasiyah, orang non-Arab (mawali) seperti Persia menduduki jabatan penting, misalnya keluarga Barmak sebagai wazir. Para sarjana Kristen, Yahudi, dan Sabian ikut bekerja di Baitul Hikmah.',
    question: 'Apa dampak jangka panjang paling masuk akal dari kebijakan ini terhadap kemajuan peradaban?',
    options: [
      'Menurunkan mutu ilmu karena terlalu banyak bahasa',
      'Mempercepat pertukaran gagasan lintas budaya sehingga memperkaya ilmu pengetahuan dan administrasi',
      'Tidak berdampak karena jabatan hanya simbolis',
      'Menyebabkan seluruh ilmuwan berasal dari satu suku',
    ],
    correctIndex: 1,
    explanation: 'Keterbukaan merekrut talenta dan menggabungkan tradisi ilmu dari berbagai bangsa.',
  },
  {
    id: 'hots_6', chapter: 0, difficulty: 'analisis', level: 'C4 Menganalisis',
    topic: 'Penyebab kemunduran',
    caseText:
      'Setelah abad ke-9, khalifah makin bergantung pada pengawal Turki dan para amir; gubernur provinsi mendirikan dinasti semi-merdeka; pajak dari provinsi tidak lagi mengalir ke Baghdad.',
    question: 'Rangkaian kondisi di atas paling tepat menggambarkan penyebab kemunduran dari sisi...',
    options: [
      'Melemahnya otoritas politik pusat dan desentralisasi kekuasaan',
      'Kemajuan teknologi senjata yang terlalu cepat',
      'Meningkatnya kekuasaan khalifah secara mutlak',
      'Hilangnya seluruh jalur perdagangan darat',
    ],
    correctIndex: 0,
    explanation: 'Dominasi militer dan lahirnya dinasti-dinasti otonom melemahkan kekuasaan pusat.',
  },
  {
    id: 'hots_7', chapter: 0, difficulty: 'analisis', level: 'C5 Mengevaluasi',
    topic: 'Kejatuhan Baghdad 1258',
    caseText:
      'Tahun 1258 pasukan Mongol di bawah Hulagu mengepung dan menaklukkan Baghdad. Perpustakaan dan banyak karya ilmiah rusak; Khalifah al-Musta’sim wafat.',
    question: 'Argumen yang paling kuat bahwa peristiwa 1258 adalah titik akhir, BUKAN satu-satunya penyebab kemunduran, adalah...',
    options: [
      'Karena Baghdad sebelumnya adalah kota terkecil di dunia',
      'Karena kekuasaan politik dan ekonomi Abbasiyah sudah lama melemah sehingga kota tak mampu bertahan',
      'Karena bangsa Mongol tidak memiliki pasukan besar',
      'Karena tidak ada kerusakan perpustakaan',
    ],
    correctIndex: 1,
    explanation: 'Kelemahan internal berabad-abad membuat pertahanan rapuh; serangan Mongol menjadi pukulan terakhir.',
  },
  {
    id: 'hots_8', chapter: 0, difficulty: 'analisis', level: 'C6 Mencipta',
    topic: 'Relevansi masa kini',
    caseText:
      'Sebuah sekolah ingin meniru semangat Baitul Hikmah: mengumpulkan guru dan siswa dari berbagai latar belakang untuk menerjemahkan, meneliti, dan berdiskusi.',
    question: 'Rancangan program yang PALING selaras dengan semangat Baitul Hikmah adalah...',
    options: [
      'Perpustakaan tertutup yang hanya boleh dibaca guru senior',
      'Pusat literasi terbuka: kolaborasi lintas kelas, terjemahan sumber asing, riset kecil, dan forum diskusi terbuka',
      'Lomba menghafal tanpa diskusi',
      'Larangan membaca buku dari luar sekolah',
    ],
    correctIndex: 1,
    explanation: 'Baitul Hikmah menggabungkan koleksi, penerjemahan, penelitian, dan debat terbuka lintas budaya.',
  },
];

export const HOTS_QUESTION_IDS = HOTS_QUESTIONS.map((q) => q.id);
export const getHotsQuestions = (ids: string[]): HotsQuestion[] =>
  ids.map((id) => HOTS_QUESTIONS.find((q) => q.id === id)).filter((q): q is HotsQuestion => !!q);
