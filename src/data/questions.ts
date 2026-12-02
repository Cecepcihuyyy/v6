import type { QuizQuestion } from '../types/game';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // ================= CHAPTER 1 =================
  {
    id: 'q_c1_1',
    chapter: 1,
    difficulty: 'dasar',
    topic: 'Berdirinya Dinasti Abbasiyah',
    question: 'Dinasti Abbasiyah resmi berdiri menggantikan Dinasti Umayyah pada tahun...',
    options: ['661 M / 41 H', '750 M / 132 H', '762 M / 145 H', '1258 M / 656 H'],
    correctIndex: 1,
    explanation:
      'Dinasti Abbasiyah berdiri pada tahun 750 M (132 H) setelah mengalahkan Dinasti Umayyah pada Pertempuran Sungai Zab.',
  },
  {
    id: 'q_c1_2',
    chapter: 1,
    difficulty: 'dasar',
    topic: 'Khalifah Pertama',
    question: 'Siapakah khalifah pertama Dinasti Abbasiyah yang dibaiat di Masjid Kufah?',
    options: [
      'Abu Ja’far al-Mansur',
      'Harun ar-Rasyid',
      'Abu al-Abbas as-Saffah',
      'Abdullah al-Ma’mun',
    ],
    correctIndex: 2,
    explanation:
      'Abu al-Abbas as-Saffah adalah khalifah pertama Dinasti Abbasiyah (750–754 M) yang dibaiat di Kufah.',
  },
  {
    id: 'q_c1_3',
    chapter: 1,
    difficulty: 'menengah',
    topic: 'Peran Tokoh Revolusi',
    question:
      'Tokoh panglima yang berperan besar menggalang kekuatan rakyat di Khurasan dengan mengibarkan panji hitam Bani Abbas adalah...',
    options: [
      'Abu Muslim al-Khurasani',
      'Tariq bin Ziyad',
      'Khalid bin Walid',
      'Nizam al-Mulk',
    ],
    correctIndex: 0,
    explanation:
      'Abu Muslim al-Khurasani berhasil menghimpun dukungan masyarakat Khurasan dan golongan Mawali untuk memenangkan gerakan Bani Abbas.',
  },
  {
    id: 'q_c1_4',
    chapter: 1,
    difficulty: 'menengah',
    topic: 'Latar Belakang Sosial',
    question:
      'Mengapa golongan Mawali (Muslim non-Arab) banyak mendukung gerakan Bani Abbas pada akhir masa Dinasti Umayyah?',
    options: [
      'Karena ingin memindahkan pusat ibadah ke Persia',
      'Karena merasa diperlakukan kurang adil dalam hak sosial dan pajak oleh penguasa Umayyah akhir',
      'Karena dijanjikan pembebasan dari kewajiban zakat',
      'Karena menolak penggunaan bahasa Arab dalam Al-Qur’an',
    ],
    correctIndex: 1,
    explanation:
      'Ketidakpuasan golongan Mawali akibat perlakuan diskriminatif di akhir masa Umayyah mendorong mereka mendukung gerakan Bani Abbas yang lebih inklusif.',
  },
  {
    id: 'q_c1_5',
    chapter: 1,
    difficulty: 'analisis',
    topic: 'Asal-Usul Nama Abbasiyah',
    question:
      'Nama "Abbasiyah" diambil dari nama paman Nabi Muhammad SAW yang menjadi leluhur keluarga penguasa dinasti ini, yaitu...',
    options: [
      'Hamzah bin Abdul Muthalib',
      'Abu Thalib bin Abdul Muthalib',
      'Al-Abbas bin Abdul Muthalib',
      'Zubair bin Awwam',
    ],
    correctIndex: 2,
    explanation:
      'Dinasti Abbasiyah dinisbatkan kepada Al-Abbas bin Abdul Muthalib, paman Nabi Muhammad SAW.',
  },

  // ================= CHAPTER 2 =================
  {
    id: 'q_c2_1',
    chapter: 2,
    difficulty: 'dasar',
    topic: 'Pembangunan Baghdad',
    question:
      'Khalifah yang memindahkan ibu kota ke Baghdad dan merancang Kota Bundar (Madinah as-Salam) pada 762 M adalah...',
    options: [
      'Abu al-Abbas as-Saffah',
      'Abu Ja’far al-Mansur',
      'Al-Mu’tashim Billah',
      'Al-Musta’shim Billah',
    ],
    correctIndex: 1,
    explanation:
      'Abu Ja’far al-Mansur (754–775 M) membangun Baghdad pada 762 M dan menata fondasi birokrasi pemerintahan Abbasiyah.',
  },
  {
    id: 'q_c2_2',
    chapter: 2,
    difficulty: 'dasar',
    topic: 'Lokasi Strategis Baghdad',
    question: 'Kota Baghdad dibangun di tepi sungai besar yang sangat mendukung perdagangan dan pertanian, yaitu...',
    options: ['Sungai Nil', 'Sungai Tigris', 'Sungai Indus', 'Sungai Amu Darya'],
    correctIndex: 1,
    explanation:
      'Baghdad dibangun di tepi Sungai Tigris (dekat jalur Sungai Eufrat), menjadikannya simpul pelayaran, irigasi, dan perdagangan internasional.',
  },
  {
    id: 'q_c2_3',
    chapter: 2,
    difficulty: 'menengah',
    topic: 'Kejayaan Harun ar-Rasyid',
    question:
      'Pada masa pemerintahan Khalifah Harun ar-Rasyid (786–809 M), kemajuan peradaban diwujudkan melalui pendirian fasilitas umum berupa...',
    options: [
      'Rumah sakit umum (Bimaristan) pertama di Baghdad dan Khizanah al-Hikmah',
      'Penutupan jalur perdagangan Jalur Sutra',
      'Pemindahan ibu kota ke Damaskus',
      'Penghapusan jabatan wazir dan hakim',
    ],
    correctIndex: 0,
    explanation:
      'Harun ar-Rasyid mendirikan rumah sakit umum (Bimaristan), memperluas pendidikan, serta merintis Khizanah al-Hikmah.',
  },
  {
    id: 'q_c2_4',
    chapter: 2,
    difficulty: 'menengah',
    topic: 'Kebijakan Al-Ma’mun',
    question:
      'Kontribusi paling menonjol Khalifah Abdullah al-Ma’mun (813–833 M) bagi perkembangan ilmu pengetahuan adalah...',
    options: [
      'Membangun Tembok Besar di perbatasan utara',
      'Mengembangkan Baitul Hikmah menjadi pusat riset, perpustakaan agung, dan lembaga penerjemahan',
      'Menggantikan seluruh kitab ilmu dengan buku sejarah militer',
      'Melarang penerjemahan naskah Yunani dan Persia',
    ],
    correctIndex: 1,
    explanation:
      'Al-Ma’mun memperbesar Baitul Hikmah dan mendorong penerjemahan karya-karya ilmiah serta penelitian astronomi.',
  },
  {
    id: 'q_c2_5',
    chapter: 2,
    difficulty: 'analisis',
    topic: 'Tata Kelola Pemerintahan',
    question:
      'Dalam sistem pemerintahan Abbasiyah, jabatan tertinggi pembantu khalifah yang mengoordinasikan kementerian (Diwan) disebut...',
    options: ['Amirul Bahri', 'Wazir', 'Muhtasib', 'Syahbandar'],
    correctIndex: 1,
    explanation:
      'Wazir berfungsi seperti perdana menteri yang membantu khalifah memimpin administrasi negara dan lembaga-lembaga diwan.',
  },

  // ================= CHAPTER 3 =================
  {
    id: 'q_c3_1',
    chapter: 3,
    difficulty: 'dasar',
    topic: 'Baitul Hikmah',
    question: 'Apa fungsi utama Baitul Hikmah di Kota Baghdad pada masa Dinasti Abbasiyah?',
    options: [
      'Benteng pertahanan pasukan berkuda',
      'Perpustakaan agung, pusat penerjemahan, dan lembaga riset ilmu pengetahuan',
      'Pasar khusus perdagangan rempah dan sutra',
      'Pengadilan tinggi bagi pedagang asing',
    ],
    correctIndex: 1,
    explanation:
      'Baitul Hikmah adalah pusat intelektual terbesar yang berfungsi sebagai perpustakaan, akademi penerjemahan, dan tempat diskusi para ilmuwan.',
  },
  {
    id: 'q_c3_2',
    chapter: 3,
    difficulty: 'dasar',
    topic: 'Al-Khawarizmi',
    question:
      'Ilmuwan Baitul Hikmah yang menulis kitab Al-Jabr wa al-Muqabalah dan dikenal sebagai Bapak Aljabar adalah...',
    options: ['Ibnu Sina', 'Al-Kindi', 'Al-Khawarizmi', 'Al-Farghani'],
    correctIndex: 2,
    explanation:
      'Muhammad bin Musa al-Khawarizmi menulis Al-Jabr wa al-Muqabalah dan mempopulerkan konsep algoritma serta angka nol.',
  },
  {
    id: 'q_c3_3',
    chapter: 3,
    difficulty: 'menengah',
    topic: 'Kedokteran Islam',
    question:
      'Pasangan tokoh ilmuwan kedokteran dan karya monumentalnya yang tepat pada masa keemasan Islam adalah...',
    options: [
      'Ibnu Sina – Al-Qanun fi al-Tibb dan Ar-Razi – Al-Hawi',
      'Al-Kindi – Al-Qanun fi al-Tibb dan Al-Farghani – Al-Hawi',
      'Al-Khawarizmi – Al-Judari wa al-Hasbah',
      'Ar-Razi – Jawami Ilm an-Nujum',
    ],
    correctIndex: 0,
    explanation:
      'Ibnu Sina menyusun Al-Qanun fi al-Tibb, sedangkan Abu Bakar Ar-Razi menyusun ensiklopedia medis Al-Hawi dan risalah cacar-campak.',
  },
  {
    id: 'q_c3_4',
    chapter: 3,
    difficulty: 'menengah',
    topic: 'Filsafat & Astronomi',
    question:
      'Ilmuwan yang dikenal sebagai filsuf Muslim pertama adalah _____, sedangkan astronom pengukur keliling bumi dan perancang Nilometer adalah _____.',
    options: [
      'Al-Farghani ; Ibnu Sina',
      'Al-Kindi ; Al-Farghani',
      'Ar-Razi ; Al-Khawarizmi',
      'Al-Khawarizmi ; Al-Kindi',
    ],
    correctIndex: 1,
    explanation:
      'Al-Kindi dikenal sebagai perintis filsafat Islam, sedangkan Al-Farghani adalah astronom terkemuka penulis Jawami Ilm an-Nujum.',
  },
  {
    id: 'q_c3_5',
    chapter: 3,
    difficulty: 'analisis',
    topic: 'Gerakan Penerjemahan',
    question:
      'Mengapa gerakan penerjemahan di Baitul Hikmah sangat penting bagi kemajuan ilmu pengetahuan dunia?',
    options: [
      'Karena hanya menyimpan naskah asli tanpa dibaca',
      'Karena melestarikan naskah Yunani, Persia, dan India sekaligus menguji, mengkritisi, dan melahirkan ilmu baru',
      'Karena mengganti seluruh huruf Arab dengan huruf Yunani',
      'Karena melarang eksperimen ilmiah di laboratorium',
    ],
    correctIndex: 1,
    explanation:
      'Para ilmuwan Baitul Hikmah menerjemahkan sekaligus mengembangkan teori baru berbasis eksperimen dan observasi.',
  },

  // ================= CHAPTER 4 =================
  {
    id: 'q_c4_1',
    chapter: 4,
    difficulty: 'dasar',
    topic: 'Pendidikan Islam',
    question:
      'Lembaga pendidikan tinggi terkenal di Baghdad yang didirikan oleh Wazir Nizam al-Mulk lengkap dengan beasiswa dan asrama adalah...',
    options: [
      'Kuttab Al-Mansur',
      'Madrasah Nizamiyah',
      'Diwan al-Kharaj',
      'Observatorium Syammasiyah',
    ],
    correctIndex: 1,
    explanation:
      'Madrasah Nizamiyah didirikan di Baghdad pada abad ke-11 M dengan fasilitas asrama, perpustakaan, dan beasiswa pelajar.',
  },
  {
    id: 'q_c4_2',
    chapter: 4,
    difficulty: 'menengah',
    topic: 'Ekonomi & Perdagangan',
    question:
      'Untuk menghindari risiko perampokan koin emas dan perak dalam perjalanan dagang jarak jauh, para saudagar Baghdad menggunakan sistem pembayaran non-tunai bernama...',
    options: ['Kharaj', 'Suftajah', 'Jizyah', 'Ghanimah'],
    correctIndex: 1,
    explanation:
      'Suftajah adalah surat perintah bayar (cek/wesel awal) yang memungkinkan pedagang mencairkan dana di kota tujuan dengan aman.',
  },
  {
    id: 'q_c4_3',
    chapter: 4,
    difficulty: 'menengah',
    topic: 'Administrasi Diwan',
    question:
      'Lembaga administrasi pemerintahan Abbasiyah yang bertugas mengelola urusan pos dan informasi berita negara adalah...',
    options: ['Diwan al-Barid', 'Diwan al-Jund', 'Diwan al-Kharaj', 'Diwan al-Mazalim'],
    correctIndex: 0,
    explanation:
      'Diwan al-Barid mengelola jaringan pos cepat yang menghubungkan pusat Baghdad dengan seluruh provinsi.',
  },
  {
    id: 'q_c4_4',
    chapter: 4,
    difficulty: 'dasar',
    topic: 'Seni dan Kebudayaan',
    question:
      'Seni tulisan indah huruf Arab yang berkembang pesat dalam penulisan mushaf dan ornamen arsitektur Abbasiyah adalah...',
    options: ['Fresko', 'Kaligrafi (Khat)', 'Patung marmer', 'Seni wayang kulit'],
    correctIndex: 1,
    explanation:
      'Seni kaligrafi (khat) berkembang sangat indah pada naskah Al-Qur’an, kitab ilmu pengetahuan, dan hiasan dinding masjid maupun istana.',
  },
  {
    id: 'q_c4_5',
    chapter: 4,
    difficulty: 'analisis',
    topic: 'Kehidupan Sosial',
    question:
      'Pernyataan berikut yang paling tepat menggambarkan hubungan kemajuan ekonomi dan pendidikan pada masa keemasan Abbasiyah adalah...',
    options: [
      'Ekonomi maju berkat pajak pertanian dan perdagangan Jalur Sutra sehingga negara mampu membiayai sekolah, rumah sakit, dan riset ilmuwan',
      'Pendidikan hanya diberikan kepada keluarga bangsawan tanpa dukungan dana negara',
      'Kegiatan pasar dilarang agar rakyat hanya membaca buku',
      'Kemajuan seni menghentikan seluruh kegiatan perdagangan luar negeri',
    ],
    correctIndex: 0,
    explanation:
      'Kemakmuran ekonomi dari sektor perdagangan dan pertanian menopang pembiayaan madrasah, perpustakaan, dan riset ilmiah.',
  },

  // ================= CHAPTER 5 =================
  {
    id: 'q_c5_1',
    chapter: 5,
    difficulty: 'dasar',
    topic: 'Jatuhnya Baghdad',
    question: 'Pada tahun berapakah Kota Baghdad jatuh dan dihancurkan oleh pasukan Mongol?',
    options: ['750 M / 132 H', '833 M / 218 H', '1067 M / 459 H', '1258 M / 656 H'],
    correctIndex: 3,
    explanation:
      'Baghdad jatuh ke tangan pasukan Mongol pada tahun 1258 M (656 H), menandai berakhirnya Kekhalifahan Abbasiyah di Baghdad.',
  },
  {
    id: 'q_c5_2',
    chapter: 5,
    difficulty: 'dasar',
    topic: 'Tokoh Penyerang Mongol',
    question: 'Siapakah pemimpin pasukan Mongol yang mengepung dan menghancurkan Kota Baghdad pada 1258 M?',
    options: ['Timur Lenk', 'Hulagu Khan', 'Attila', 'Marwan II'],
    correctIndex: 1,
    explanation:
      'Hulagu Khan (cucu Jenghis Khan) memimpin serangan Mongol ke Baghdad pada 1258 M pada masa Khalifah Al-Musta’shim Billah.',
  },
  {
    id: 'q_c5_3',
    chapter: 5,
    difficulty: 'menengah',
    topic: 'Faktor Internal',
    question: 'Berikut ini yang termasuk faktor INTERNAL kemunduran Dinasti Abbasiyah adalah...',
    options: [
      'Invasi pasukan Mongol pimpinan Hulagu Khan',
      'Serangan Perang Salib dari Eropa',
      'Perebutan kekuasaan istana, dominasi pengawal militer Turki, dan munculnya dinasti kecil yang memisahkan diri',
      'Perubahan iklim kutub utara',
    ],
    correctIndex: 2,
    explanation:
      'Konflik internal istana, lemahnya kendali khalifah atas militer, dan disintegrasi wilayah merupakan faktor internal utama.',
  },
  {
    id: 'q_c5_4',
    chapter: 5,
    difficulty: 'menengah',
    topic: 'Faktor Eksternal',
    question: 'Selain serangan Mongol, faktor eksternal yang turut melemahkan wilayah dunia Islam menjelang akhir Abbasiyah adalah...',
    options: [
      'Perang Salib yang berlangsung panjang di kawasan Syam dan Palestina',
      'Pendirian Baitul Hikmah di Baghdad',
      'Pembangunan Kota Bundar Baghdad',
      'Penemuan angka nol oleh Al-Khawarizmi',
    ],
    correctIndex: 0,
    explanation:
      'Rangkaian Perang Salib turut menguras energi militer dan stabilitas kawasan dunia Islam sebelum kedatangan Mongol.',
  },
  {
    id: 'q_c5_5',
    chapter: 5,
    difficulty: 'analisis',
    topic: 'Ibrah Sejarah',
    question:
      'Ibrah (pelajaran berharga) terpenting yang dapat dipetik siswa MTs dari runtuhnya Dinasti Abbasiyah adalah...',
    options: [
      'Ilmu pengetahuan tidak penting dibandingkan kekayaan pribadi',
      'Persatuan umat, kepemimpinan yang amanah, dan kewaspadaan menjaga keutuhan bangsa harus selalu dipelihara',
      'Kota besar tidak memerlukan sistem pertahanan yang kuat',
      'Perbedaan pendapat harus diselesaikan dengan peperangan saudara',
    ],
    correctIndex: 1,
    explanation:
      'Sejarah mengajarkan bahwa perpecahan internal dan lemahnya persatuan dapat meruntuhkan peradaban sebesar Baghdad.',
  },

  // ================= EVALUASI AKHIR (CHAPTER 0 - 10 SOAL) =================
  {
    id: 'q_final_1',
    chapter: 0,
    difficulty: 'dasar',
    topic: 'Sejarah Berdiri',
    question: 'Kemenangan Bani Abbas atas Dinasti Umayyah pada 750 M terjadi dalam peristiwa...',
    options: [
      'Pertempuran Sungai Zab',
      'Perjanjian Hudaibiyah',
      'Pertempuran Ain Jalut',
      'Pembukaan Kota Makkah',
    ],
    correctIndex: 0,
    explanation: 'Pertempuran Sungai Zab (750 M) menjadi titik akhir kekuasaan Dinasti Umayyah di Damaskus.',
  },
  {
    id: 'q_final_2',
    chapter: 0,
    difficulty: 'dasar',
    topic: 'Khalifah Pertama',
    question: 'Khalifah pertama Dinasti Abbasiyah bergelar As-Saffah, nama aslinya adalah...',
    options: [
      'Abu Ja’far al-Mansur',
      'Abu al-Abbas Abdullah bin Muhammad',
      'Harun ar-Rasyid',
      'Al-Ma’mun',
    ],
    correctIndex: 1,
    explanation: 'Abu al-Abbas as-Saffah merupakan khalifah pertama Dinasti Abbasiyah (750–754 M).',
  },
  {
    id: 'q_final_3',
    chapter: 0,
    difficulty: 'menengah',
    topic: 'Kota Baghdad',
    question: 'Baghdad dijuluki "Madinah as-Salam" yang artinya...',
    options: [
      'Kota Ilmuwan',
      'Kota Kedamaian',
      'Kota Seribu Benteng',
      'Kota Perdagangan',
    ],
    correctIndex: 1,
    explanation: 'Abu Ja’far al-Mansur memberi nama resmi Baghdad sebagai Madinah as-Salam (Kota Kedamaian).',
  },
  {
    id: 'q_final_4',
    chapter: 0,
    difficulty: 'menengah',
    topic: 'Masa Keemasan',
    question:
      'Dua khalifah besar yang paling sering disebut sebagai puncak masa keemasan ilmu pengetahuan dan kemakmuran Abbasiyah adalah...',
    options: [
      'As-Saffah dan Al-Musta’shim',
      'Harun ar-Rasyid dan Al-Ma’mun',
      'Marwan II dan Muawiyah',
      'Al-Mutawakkil dan Al-Qahir',
    ],
    correctIndex: 1,
    explanation: 'Harun ar-Rasyid dan putranya Al-Ma’mun membawa puncak kejayaan ekonomi dan intelektual Baghdad.',
  },
  {
    id: 'q_final_5',
    chapter: 0,
    difficulty: 'dasar',
    topic: 'Ilmuwan Muslim',
    question: 'Istilah "Aljabar" dan "Algoritma" dalam matematika modern berasal dari karya dan nama ilmuwan Muslim...',
    options: ['Ibnu Sina', 'Al-Kindi', 'Al-Khawarizmi', 'Ar-Razi'],
    correctIndex: 2,
    explanation: 'Aljabar berasal dari kitab Al-Jabr karya Al-Khawarizmi, dan Algoritma dari pelafalan Latin namanya (Algoritmi).',
  },
  {
    id: 'q_final_6',
    chapter: 0,
    difficulty: 'menengah',
    topic: 'Ilmuwan Muslim',
    question:
      'Karya kedokteran monumental Ibnu Sina yang dijadikan buku ajar standar di Eropa hingga abad ke-17 adalah...',
    options: [
      'Al-Qanun fi al-Tibb',
      'Al-Jabr wa al-Muqabalah',
      'Jawami Ilm an-Nujum',
      'Ihya Ulumuddin',
    ],
    correctIndex: 0,
    explanation: 'Al-Qanun fi al-Tibb (The Canon of Medicine) merupakan ensiklopedia kedokteran karya Ibnu Sina.',
  },
  {
    id: 'q_final_7',
    chapter: 0,
    difficulty: 'menengah',
    topic: 'Ilmuwan Muslim',
    question:
      'Ilmuwan Baitul Hikmah yang berhasil membedakan penyakit cacar dan campak secara klinis dalam kitabnya adalah...',
    options: ['Al-Farghani', 'Abu Bakar Ar-Razi', 'Al-Kindi', 'Al-Ya’qubi'],
    correctIndex: 1,
    explanation: 'Ar-Razi menulis risalah Al-Judari wa al-Hasbah yang menjelaskan perbedaan klinis cacar dan campak.',
  },
  {
    id: 'q_final_8',
    chapter: 0,
    difficulty: 'menengah',
    topic: 'Kemajuan Peradaban',
    question:
      'Penggunaan kertas yang dipelajari dari Tiongkok di Baghdad sejak abad ke-8 M berdampak langsung pada...',
    options: [
      'Berkurangnya jumlah perpustakaan',
      'Pesatnya penyalinan buku, penerjemahan naskah, dan penyebaran ilmu pengetahuan',
      'Terhentinya sistem Madrasah Nizamiyah',
      'Digantikannya bahasa Arab oleh bahasa Latin',
    ],
    correctIndex: 1,
    explanation:
      'Pabrik kertas di Baghdad membuat produksi buku lebih murah dan cepat sehingga literasi dan penerjemahan berkembang pesat.',
  },
  {
    id: 'q_final_9',
    chapter: 0,
    difficulty: 'analisis',
    topic: 'Faktor Kemunduran',
    question:
      'Dominasi dinasti lokal seperti Buwaihi dan Saljuk di Baghdad menunjukkan salah satu gejala kemunduran internal berupa...',
    options: [
      'Kekuasaan khalifah hanya menjadi simbol seremonial sementara kendali politik dipegang kekuatan lain',
      'Khalifah memimpin langsung seluruh pasukan hingga ke Asia Timur',
      'Seluruh provinsi bersatu penuh di bawah satu komando pusat',
      'Baitul Hikmah dibuka untuk seluruh rakyat tanpa biaya',
    ],
    correctIndex: 0,
    explanation:
      'Pada periode akhir, banyak khalifah Abbasiyah kehilangan kekuasaan politik efektif karena didominasi pengawal Turki atau dinasti Buwaihi/Saljuk.',
  },
  {
    id: 'q_final_10',
    chapter: 0,
    difficulty: 'analisis',
    topic: 'Kemunduran & Ibrah',
    question:
      'Apa dampak terbesar peristiwa jatuhnya Baghdad tahun 1258 M oleh pasukan Hulagu Khan terhadap khazanah keilmuan Islam?',
    options: [
      'Dibangunnya Baitul Hikmah kedua yang lebih megah oleh Hulagu Khan',
      'Hancurnya perpustakaan, terbakarnya ribuan manuskrip berharga, dan berakhirnya kekhalifahan Abbasiyah di Baghdad',
      'Berdirinya Kota Bundar Baghdad untuk pertama kali',
      'Mulainya masa pemerintahan Abu al-Abbas as-Saffah',
    ],
    correctIndex: 1,
    explanation:
      'Invasi Mongol 1258 M menghancurkan infrastruktur kota, Baitul Hikmah, serta meruntuhkan pusat kekhalifahan Abbasiyah di Baghdad.',
  },
];
